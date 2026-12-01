// Token-based authentication on the client.
//  - access token (short life) is kept in memory only
//  - refresh token (longer life) is kept in secure storage
//  - on a 401 we refresh once and retry the request
import { API_URL } from './config';
import { secure } from './storage';

let accessToken = null;
let accessExpiresAt = 0;
let refreshing = null;
let onSessionEnd = () => {};

export const setSessionEndHandler = (fn) => { onSessionEnd = fn; };
export const tokenInfo = () => ({ accessToken, secondsLeft: Math.max(0, Math.round((accessExpiresAt - Date.now()) / 1000)) });

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let res;
  try {
    res = await fetch(API_URL + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), data, { status: res.status });
  return data;
}

export async function saveTokens(data) {
  accessToken = data.accessToken;
  accessExpiresAt = Date.now() + data.accessExpiresIn * 1000;
  await secure.set('refreshToken', data.refreshToken);
}

export async function clearTokens() {
  accessToken = null;
  accessExpiresAt = 0;
  await secure.remove('refreshToken');
}

export function refreshSession() {
  // Only one refresh at a time: the server rotates the token on every use.
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await secure.get('refreshToken');
      if (!refreshToken) return null;
      try {
        const data = await request('POST', '/api/refresh', { refreshToken });
        await saveTokens(data);
        return data.user;
      } catch (e) {
        if (e.status === 401) await clearTokens();
        throw e;
      }
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
}

/** Public call (login, register ...). */
export const post = (path, body) => request('POST', path, body);

/** Protected call: sends the access token and renews it when it has expired. */
export async function authed(method, path, body) {
  try {
    return await request(method, path, body);
  } catch (e) {
    if (e.status !== 401) throw e;
    try {
      if (!(await refreshSession())) throw e;
      return await request(method, path, body);
    } catch (e2) {
      if (e2.status === 401) { await clearTokens(); onSessionEnd(e2.message); }
      throw e2;
    }
  }
}
