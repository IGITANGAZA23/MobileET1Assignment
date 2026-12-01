/**
 * Auth server for the homework app. Uses only Node.js built-ins (no npm install).
 * DEMO NOTE: no real e-mail service is connected, so codes are printed in this
 * terminal and exposed through /api/dev/* so the app can show a "demo inbox".
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
// Demo helpers are only ever enabled when the server is private to this computer.
const DEMO_MODE = HOST === '127.0.0.1' || process.env.DEMO_MODE === '1';
const ACCESS_TTL = Number(process.env.ACCESS_TTL || 120);          // seconds
const REFRESH_TTL = Number(process.env.REFRESH_TTL || 30 * 60);    // idle timeout, seconds
const CODE_TTL = 10 * 60;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data.json');
const SECRET_FILE = path.join(path.dirname(DB_FILE), 'secret.key');
const WEB_DIR = path.join(__dirname, '..', 'web');

const now = () => Math.floor(Date.now() / 1000);

/* ---------- tiny JSON database ---------- */
let db = { users: [], sessions: [] };
if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
const save = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
if (!fs.existsSync(SECRET_FILE)) fs.writeFileSync(SECRET_FILE, crypto.randomBytes(48).toString('hex'));
const SECRET = fs.readFileSync(SECRET_FILE, 'utf8').trim();
const ROLES = ['student', 'teacher', 'admin'];
let nextNumber = db.users.reduce((n, u) => Math.max(n, Number((u.userNo || '').slice(5)) || 0), 0);
const newUserNo = () => 'AUTH-' + String(++nextNumber).padStart(4, '0');
for (const u of db.users) { u.userNo = u.userNo || newUserNo(); u.role = u.role || 'student'; }
const inbox = {};          // email -> latest demo messages (memory only)
const challenges = {};     // 2FA login challenges (memory only)
const failures = {};       // brute-force protection

/* ---------- crypto helpers ---------- */
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
};
const checkPassword = (password, stored) => {
  const [salt, hash] = stored.split(':');
  return safeEqual(crypto.scryptSync(String(password), salt, 64).toString('hex'), hash);
};

/* ---------- dummy test accounts (server/seed.json), only on this computer ---------- */
if (HOST === '127.0.0.1' && process.env.SEED !== '0') {
  const seedFile = path.join(__dirname, 'seed.json');
  const accounts = fs.existsSync(seedFile) ? JSON.parse(fs.readFileSync(seedFile, 'utf8')).accounts : [];
  for (const { name, email, password, role } of accounts) {
    if (db.users.some((u) => u.email === email)) continue;
    db.users.push({ id: crypto.randomUUID(), userNo: newUserNo(), role, name, email, password: hashPassword(password), verified: true, createdAt: new Date().toISOString() });
    save();
  }
}

/* ---------- JSON Web Token (HS256) ---------- */
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const hmac = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
function signJwt(payload, ttl) {
  const body = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ ...payload, iat: now(), exp: now() + ttl });
  return body + '.' + hmac(body);
}
function verifyJwt(token) {
  const parts = String(token).split('.');
  if (parts.length !== 3 || !safeEqual(hmac(parts[0] + '.' + parts[1]), parts[2])) return null;
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  return payload.exp > now() ? payload : null;
}

/* ---------- TOTP (RFC 6238), works with Google/Microsoft Authenticator ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
  let bits = '';
  for (const byte of buf) bits += byte.toString(2).padStart(8, '0');
  return bits.match(/.{1,5}/g).map((c) => B32[parseInt(c.padEnd(5, '0'), 2)]).join('');
}
function base32Decode(str) {
  let bits = '';
  for (const ch of str) bits += B32.indexOf(ch).toString(2).padStart(5, '0');
  return Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
}
function totp(secret, counter = Math.floor(now() / 30)) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const offset = h[h.length - 1] & 15;
  return String((h.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}
/** Accepts the previous/current/next 30s window; a code can't be used twice. */
function checkTotp(user, secret, code) {
  const current = Math.floor(now() / 30);
  for (let c = current - 1; c <= current + 1; c++) {
    if (c > (user.lastTotpCounter || 0) && safeEqual(totp(secret, c), code)) {
      user.lastTotpCounter = c;
      return true;
    }
  }
  return false;
}

/* ---------- helpers ---------- */
class Reply {
  constructor(status, data, headers) { this.status = status; this.data = data; this.headers = headers; }
}
const hits = {};   // rate limiter memory
// Deliberately "server shaped" data (snake_case, price in cents) for the parsing exercise.
const PRODUCTS = [
  [1, 'Phone case', 850000, 12], [2, 'USB-C cable', 400000, 40], [3, 'Power bank', 2500000, 7],
  [4, 'Wireless earbuds', 3200000, 0], [5, 'Screen protector', 300000, 25], [6, 'Phone stand', 600000, 15],
].map(([product_id, product_name, price_cents, stock_qty]) => ({ product_id, product_name, price_cents, currency_code: 'RWF', stock_qty }));
class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const normEmail = (v) => text(v).toLowerCase();
const findUser = (email) => db.users.find((u) => u.email === normEmail(email));
/** Identification: who do you claim to be? Either an e-mail address or a user ID. */
const identify = (value) => findUser(value) || db.users.find((u) => u.userNo.toLowerCase() === normEmail(value));
/** Authorization: what is this authenticated user allowed to do? */
function requireRole(user, ...allowed) {
  if (!allowed.includes(user.role))
    throw new HttpError(403, `Access denied: your role is "${user.role}"; this needs ${allowed.join(' or ')}.`);
}
const publicUser = (u) => ({
  id: u.id, userNo: u.userNo, role: u.role, name: u.name, email: u.email, verified: u.verified, createdAt: u.createdAt,
  twoFactorEnabled: !!u.totpSecret, backupCodesLeft: (u.backupCodes || []).length,
});
function validatePassword(p) {
  if (typeof p !== 'string' || p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p))
    throw new HttpError(422, 'Password needs at least 8 characters, with a letter and a number.');
}
function guard(key) {
  const f = failures[key];
  if (f && f.until > now()) throw new HttpError(429, `Too many attempts. Try again in ${f.until - now()}s.`);
}
function fail(key, status, message) {
  const f = (failures[key] = failures[key] || { count: 0, until: 0 });
  if (++f.count >= 5) { f.count = 0; f.until = now() + 60; }
  throw new HttpError(status, message);
}
function sendCode(user, purpose) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  user.codes = user.codes || {};
  user.codes[purpose] = { hash: sha256(code), exp: now() + CODE_TTL, tries: 0 };
  const mail = { purpose, code, at: new Date().toISOString() };
  inbox[user.email] = [mail, ...(inbox[user.email] || [])].slice(0, 5);
  console.log(`\n  [demo e-mail] to ${user.email} | ${purpose} code: ${code} (valid 10 min)`);
}
function useCode(user, purpose, code) {
  const rec = user && user.codes && user.codes[purpose];
  if (!rec || rec.exp < now()) throw new HttpError(400, 'Code is wrong or expired. Request a new one.');
  if (!safeEqual(rec.hash, sha256(text(code)))) {
    if (++rec.tries >= 5) delete user.codes[purpose];
    save();
    throw new HttpError(400, 'Code is wrong or expired. Request a new one.');
  }
  delete user.codes[purpose];
}

/* ---------- sessions ---------- */
function issueTokens(user, session) {
  const refreshToken = session.id + '.' + crypto.randomBytes(32).toString('base64url');
  session.refreshHash = sha256(refreshToken);
  session.expiresAt = now() + REFRESH_TTL;
  session.lastSeen = now();
  save();
  return {
    accessToken: signJwt({ sub: user.id, sid: session.id }, ACCESS_TTL),
    refreshToken, accessExpiresIn: ACCESS_TTL, user: publicUser(user),
  };
}
function createSession(user, device, method) {
  db.sessions = db.sessions.filter((s) => s.expiresAt > now());
  const session = { id: crypto.randomUUID(), userId: user.id, device: text(device).slice(0, 60) || 'Unknown device', method, createdAt: now() };
  db.sessions.push(session);
  return issueTokens(user, session);
}
const dropSessions = (userId, keepId) => {
  db.sessions = db.sessions.filter((s) => s.userId !== userId || s.id === keepId);
};
/** After the first factor: either start a session or ask for the second factor. */
function finishFirstFactor(user, device, method) {
  if (!user.totpSecret) return createSession(user, device, method);
  const challenge = crypto.randomBytes(24).toString('base64url');
  challenges[challenge] = { userId: user.id, exp: now() + 300, tries: 0, device, method: method + ' + 2FA' };
  save();
  return { twoFactorRequired: true, challenge, email: user.email };
}
function authenticate(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const claims = token && verifyJwt(token);
  const session = claims && db.sessions.find((s) => s.id === claims.sid && s.expiresAt > now());
  const user = session && db.users.find((u) => u.id === claims.sub);
  if (!user) throw new HttpError(401, 'Your session has ended. Please log in again.');
  session.lastSeen = now();
  return { user, session };
}

/* ---------- routes ---------- */
const routes = {
  'POST /api/register': ({ body }) => {
    const name = text(body.name), email = normEmail(body.email);
    if (name.length < 2) throw new HttpError(422, 'Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, 'Please enter a valid e-mail address.');
    validatePassword(body.password);
    if (findUser(email)) throw new HttpError(409, 'An account with this e-mail already exists.');
    const user = { id: crypto.randomUUID(), userNo: newUserNo(), role: 'student', name, email, password: hashPassword(body.password), verified: false, createdAt: new Date().toISOString() };
    db.users.push(user);
    sendCode(user, 'verify-email');
    save();
    return new Reply(201, { message: `Account created. Your user ID is ${user.userNo}. Enter the 6-digit code we sent to your e-mail.`, email });
  },
  'POST /api/verify': ({ body }) => {
    const user = findUser(body.email);
    useCode(user, 'verify-email', body.code);
    user.verified = true;
    save();
    return { message: 'E-mail verified. You can now log in.' };
  },
  'POST /api/resend': ({ body }) => {
    const user = findUser(body.email);
    if (user && !user.verified) { sendCode(user, 'verify-email'); save(); }
    return { message: 'If that account needs verification, a new code was sent.' };
  },
  'POST /api/login': ({ body }) => {
    const identifier = normEmail(body.identifier || body.email);
    const user = identify(identifier);                                   // identification
    const key = 'login:' + (user ? user.email : identifier);
    guard(key);
    if (!user || !checkPassword(body.password || '', user.password))      // authentication
      fail(key, 401, 'Wrong e-mail / user ID or password.');
    delete failures[key];
    if (!user.verified) {                                                // verification
      sendCode(user, 'verify-email'); save();
      throw new HttpError(403, 'Please verify your e-mail first. A new code was sent.', { needsVerification: true, email: user.email });
    }
    return finishFirstFactor(user, body.device, 'Password');
  },
  'POST /api/login/code/request': ({ body }) => {
    const user = findUser(body.email);
    if (user && user.verified) { sendCode(user, 'login'); save(); }
    return { message: 'If that account exists, a login code was sent.' };
  },
  'POST /api/login/code/verify': ({ body }) => {
    const user = findUser(body.email);
    useCode(user, 'login', body.code);
    return finishFirstFactor(user, body.device, 'E-mail code');
  },
  'POST /api/login/2fa': ({ body }) => {
    const ch = challenges[body.challenge];
    if (!ch || ch.exp < now()) throw new HttpError(401, 'This login attempt expired. Start again.');
    const user = db.users.find((u) => u.id === ch.userId);
    const code = text(body.code).replace(/\s|-/g, '').toLowerCase();
    const backup = (user.backupCodes || []).indexOf(sha256(code));
    if (backup >= 0) user.backupCodes.splice(backup, 1);
    else if (!checkTotp(user, user.totpSecret, code)) {
      if (++ch.tries >= 5) delete challenges[body.challenge];
      throw new HttpError(400, 'Wrong or already-used authentication code.');
    }
    delete challenges[body.challenge];
    return createSession(user, ch.device, ch.method);
  },
  'POST /api/refresh': ({ body }) => {
    const token = text(body.refreshToken);
    const session = db.sessions.find((s) => s.id === token.split('.')[0]);
    if (!session || session.expiresAt <= now()) throw new HttpError(401, 'Your session has expired. Please log in again.');
    if (!safeEqual(session.refreshHash, sha256(token))) {
      // An old (already rotated) token was replayed: end the whole session.
      db.sessions = db.sessions.filter((s) => s !== session); save();
      throw new HttpError(401, 'Session revoked for your security. Please log in again.');
    }
    return issueTokens(db.users.find((u) => u.id === session.userId), session);
  },
  'POST /api/password/forgot': ({ body }) => {
    const user = findUser(body.email);
    if (user) { sendCode(user, 'reset-password'); save(); }
    return { message: 'If that account exists, a reset code was sent.' };
  },
  'POST /api/password/reset': ({ body }) => {
    validatePassword(body.newPassword);
    const user = findUser(body.email);
    useCode(user, 'reset-password', body.code);
    user.password = hashPassword(body.newPassword);
    user.verified = true;
    dropSessions(user.id);
    save();
    return { message: 'Password changed. Log in with your new password.' };
  },

  /* ----- everything below needs a valid access token ----- */
  'POST /api/logout': ({ auth }) => {
    const { session } = auth();
    db.sessions = db.sessions.filter((s) => s !== session); save();
    return { message: 'Logged out.' };
  },
  'GET /api/me': ({ auth }) => ({ user: publicUser(auth().user) }),
  'PATCH /api/me': ({ auth, body }) => {
    const { user } = auth();
    if (text(body.name).length < 2) throw new HttpError(422, 'Please enter your name.');
    user.name = text(body.name); save();
    return { user: publicUser(user), message: 'Profile updated.' };
  },
  'POST /api/me/password': ({ auth, body }) => {
    const { user, session } = auth();
    if (!checkPassword(body.currentPassword || '', user.password)) throw new HttpError(400, 'Current password is wrong.');
    validatePassword(body.newPassword);
    user.password = hashPassword(body.newPassword);
    dropSessions(user.id, session.id); save();
    return { message: 'Password changed. Other devices were logged out.' };
  },
  'POST /api/me/delete': ({ auth, body }) => {
    const { user } = auth();
    if (!checkPassword(body.password || '', user.password)) throw new HttpError(400, 'Password is wrong.');
    dropSessions(user.id);
    db.users = db.users.filter((u) => u !== user); save();
    delete inbox[user.email];
    return { message: 'Account deleted.' };
  },
  'POST /api/2fa/setup': ({ auth }) => {
    const { user } = auth();
    if (user.totpSecret) throw new HttpError(400, 'Two-factor authentication is already on.');
    user.pendingTotp = base32Encode(crypto.randomBytes(20)); save();
    return { secret: user.pendingTotp, otpauthUrl: `otpauth://totp/AuthApp:${encodeURIComponent(user.email)}?secret=${user.pendingTotp}&issuer=AuthApp` };
  },
  'POST /api/2fa/enable': ({ auth, body }) => {
    const { user } = auth();
    if (!user.pendingTotp || !checkTotp(user, user.pendingTotp, text(body.code))) throw new HttpError(400, 'Wrong code. Wait for the next one and try again.');
    user.totpSecret = user.pendingTotp;
    delete user.pendingTotp;
    const backupCodes = Array.from({ length: 6 }, () => crypto.randomBytes(5).toString('hex'));
    user.backupCodes = backupCodes.map(sha256);
    save();
    return { backupCodes, user: publicUser(user), message: 'Two-factor authentication is ON.' };
  },
  'POST /api/2fa/disable': ({ auth, body }) => {
    const { user } = auth();
    if (!checkPassword(body.password || '', user.password)) throw new HttpError(400, 'Password is wrong.');
    delete user.totpSecret; delete user.backupCodes; delete user.lastTotpCounter; save();
    return { user: publicUser(user), message: 'Two-factor authentication is OFF.' };
  },
  'GET /api/sessions': ({ auth }) => {
    const { user, session } = auth();
    return {
      sessions: db.sessions.filter((s) => s.userId === user.id && s.expiresAt > now())
        .map((s) => ({ id: s.id, device: s.device, method: s.method, createdAt: s.createdAt, lastSeen: s.lastSeen, expiresAt: s.expiresAt, current: s.id === session.id })),
    };
  },
  'POST /api/sessions/revoke': ({ auth, body }) => {
    const { user, session } = auth();
    if (body.others) dropSessions(user.id, session.id);
    else db.sessions = db.sessions.filter((s) => !(s.userId === user.id && s.id === body.id));
    save();
    return { message: 'Session(s) ended.' };
  },

  /* ----- authorization (role based access control) ----- */
  'GET /api/records/mine': ({ auth }) => {
    const { user } = auth();
    return { records: [{ student: user.name, course: 'Mobile Development', mark: 'in progress' }] };
  },
  'GET /api/records/all': ({ auth }) => {
    requireRole(auth().user, 'teacher', 'admin');
    return { records: db.users.map((u) => ({ student: u.name, id: u.userNo, course: 'Mobile Development' })) };
  },
  'GET /api/admin/users': ({ auth }) => {
    requireRole(auth().user, 'admin');
    return { users: db.users.map((u) => ({ id: u.userNo, email: u.email, role: u.role })) };
  },
  'POST /api/dev/role': ({ auth, body }) => {
    if (!DEMO_MODE) throw new HttpError(404, 'Not found');
    const { user } = auth();
    if (!ROLES.includes(body.role)) throw new HttpError(422, 'Unknown role.');
    user.role = body.role; save();
    return { user: publicUser(user), message: `Demo: your role is now ${user.role}.` };
  },

  /* ----- HTTP class exercises (API lab) ----- */
  'GET /api/lab/products': ({ query, req }) => {
    const search = (query.get('search') || '').toLowerCase();
    const items = PRODUCTS.filter((p) => p.product_name.toLowerCase().includes(search));
    const etag = '"' + sha256(JSON.stringify(items)).slice(0, 16) + '"';
    const headers = { ETag: etag, 'Cache-Control': 'private, max-age=0, must-revalidate' };
    if (req.headers['if-none-match'] === etag) return new Reply(304, null, headers);
    return new Reply(200, { total_count: items.length, items }, headers);
  },
  'GET /api/lab/products/:id': ({ params }) => {
    const item = PRODUCTS.find((p) => p.product_id === Number(params.id));
    if (!item) throw new HttpError(404, `Product ${params.id} was not found.`);
    return item;
  },
  'GET /api/lab/limited': ({ req }) => {
    const ip = req.socket.remoteAddress;
    const t = Date.now();
    hits[ip] = (hits[ip] || []).filter((x) => t - x < 10000);
    if (hits[ip].length >= 5) {
      const wait = Math.ceil((10000 - (t - hits[ip][0])) / 1000);
      return new Reply(429, { error: `Rate limit: 5 requests per 10 s. Retry in ${wait}s.` }, { 'Retry-After': String(wait) });
    }
    hits[ip].push(t);
    return { message: 'Request accepted', remaining: 5 - hits[ip].length };
  },
  'POST /api/lab/echo': ({ body }) => {
    if (!text(body.name)) throw new HttpError(422, 'Field "name" is required.');
    return new Reply(201, { received: body });
  },
  'GET /api/lab/error': () => { throw new HttpError(500, 'The server had an unexpected problem (simulated).'); },
  'GET /api/lab/slow': () => new Promise((resolve) => setTimeout(() => resolve({ message: 'Finally!' }), 4000)),
  'GET /api/lab/ping': ({ req }) => ({ message: 'pong', yourOrigin: req.headers.origin || '(same origin)' }),
  'GET /api/lab/no-cors': () => ({ message: 'A browser on another origin is not allowed to read this.' }),

  /* ----- demo helpers (stand in for a real e-mail inbox / phone) ----- */
  'POST /api/dev/inbox': ({ body }) => {
    if (!DEMO_MODE) throw new HttpError(404, 'Not found');
    return { messages: inbox[normEmail(body.email)] || [] };
  },
  'POST /api/dev/totp': ({ body }) => {
    if (!DEMO_MODE) throw new HttpError(404, 'Not found');
    const user = findUser(body.email);
    const secret = user && (user.pendingTotp || user.totpSecret);
    if (!secret) throw new HttpError(404, 'No 2FA secret for this account.');
    // If this window's code was already used, hand out the next one (still accepted).
    const current = Math.floor(now() / 30);
    return { code: totp(secret, Math.max(current, (user.lastTotpCounter || 0) + 1)), secondsLeft: 30 - (now() % 30) };
  },
};

/* ---------- HTTP server ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
// Secure communication: headers sent with every response.
const SECURITY_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  `connect-src 'self' http://localhost:${PORT} http://127.0.0.1:${PORT} https://jsonplaceholder.typicode.com`;

/** "GET /api/lab/products/7" also matches the route "GET /api/lab/products/:id". */
function match(method, url) {
  if (routes[`${method} ${url}`]) return { handler: routes[`${method} ${url}`], params: {} };
  const parts = url.split('/');
  const last = parts.pop();
  const handler = routes[`${method} ${parts.join('/')}/:id`];
  return handler ? { handler, params: { id: decodeURIComponent(last) } } : null;
}

const server = http.createServer((req, res) => {
  const [url, queryString] = req.url.split('?');
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
  // Refuse look-alike host names while the server is private to this computer.
  if (HOST === '127.0.0.1' && !LOCAL_HOST.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }
  // CORS: only pages served from this computer may read the answers.
  const origin = req.headers.origin;
  if (origin && LOCAL_ORIGIN.test(origin) && url !== '/api/lab/no-cors') {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, If-None-Match, X-Client');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH');
    res.setHeader('Access-Control-Expose-Headers', 'ETag, Retry-After');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (!url.startsWith('/api/')) {
    const file = { '/': 'index.html', '/index.html': 'index.html', '/bundle.js': 'bundle.js' }[url];
    if (!file) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)], 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP });
    return fs.createReadStream(path.join(WEB_DIR, file)).pipe(res);
  }

  const send = (status, data, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
    res.end(data === null ? undefined : JSON.stringify(data));
  };
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; if (raw.length > 10000) req.destroy(); });
  req.on('end', async () => {
    try {
      const found = match(req.method, url);
      if (!found) {
        const exists = ['GET', 'POST', 'PATCH'].some((m) => match(m, url));
        throw new HttpError(exists ? 405 : 404, exists ? 'Method not allowed' : 'Not found');
      }
      if (req.method !== 'GET' && raw && !(req.headers['content-type'] || '').includes('application/json'))
        throw new HttpError(415, 'JSON only');
      let body = {};
      try { body = raw ? JSON.parse(raw) || {} : {}; } catch (e) { throw new HttpError(400, 'The request body is not valid JSON.'); }
      const result = await found.handler({ body, req, params: found.params, query: new URLSearchParams(queryString), auth: () => authenticate(req) });
      if (result instanceof Reply) return send(result.status, result.data, result.headers);
      send(200, result);
    } catch (e) {
      if (!e.status) console.error(e);
      send(e.status || 500, { error: e.status ? e.message : 'Server error', ...(e.extra || {}) });
    }
  });
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE'
    ? `Port ${PORT} is already in use. The app may already be running: open http://localhost:${PORT}`
    : e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  const link = `http://localhost:${PORT}`;
  console.log(`\n  AuthApp is running:  ${link}\n  Keep this window open. Press Ctrl+C to stop.\n`);
  if (process.argv.includes('--open')) {
    const cmd = process.platform === 'win32' ? `start "" "${link}"` : process.platform === 'darwin' ? `open ${link}` : `xdg-open ${link}`;
    exec(cmd, () => {});
  }
});
