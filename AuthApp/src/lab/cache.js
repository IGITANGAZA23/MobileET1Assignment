// Caching: answer from memory while fresh, then ask the server "has it changed?" (ETag).
import { prefs } from '../storage';
import { http } from './http';

const memory = {};
const FRESH_MS = 10000;

export async function cachedGet(path) {
  const saved = memory[path] || JSON.parse((await prefs.get('cache:' + path)) || 'null');
  if (saved && Date.now() - saved.at < FRESH_MS) return { data: saved.data, source: 'cache (no request sent)' };
  try {
    const res = await http(path, { headers: saved?.etag ? { 'If-None-Match': saved.etag } : {} });
    const entry = res.status === 304
      ? { ...saved, at: Date.now() }
      : { data: res.data, etag: res.headers.get('ETag'), at: Date.now() };
    memory[path] = entry;
    await prefs.set('cache:' + path, JSON.stringify(entry));
    return { data: entry.data, source: res.status === 304 ? '304 Not Modified (reused saved copy)' : '200 downloaded from server' };
  } catch (e) {
    if (saved) return { data: saved.data, source: 'offline copy (server unreachable)' };
    throw e;
  }
}

export async function clearCache(path) {
  delete memory[path];
  await prefs.remove('cache:' + path);
}

/** Throttling: run at most once per `ms`, ignore extra calls. */
export function throttle(fn, ms) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last < ms) return false;
    last = now;
    fn(...args);
    return true;
  };
}

/** Parsing and transformation: server shape -> the shape the screen needs. */
export const toProduct = (raw) => ({
  id: String(raw.product_id),
  name: raw.product_name,
  price: `${(raw.price_cents / 100).toLocaleString('en-US')} ${raw.currency_code}`,
  inStock: raw.stock_qty > 0,
});
