// Data fetching with timeout, retry and clear error messages (exception handling).
import { API_URL } from '../config';

export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.name = 'ApiError'; this.status = status; }
}

const MEANING = {
  400: 'Bad request', 401: 'Please log in', 403: 'Not allowed', 404: 'Not found', 405: 'Method not allowed',
  409: 'Conflict', 422: 'Invalid data', 429: 'Too many requests', 500: 'Server error',
};

/** Secure communication: plain http is only tolerated for this computer or the local Wi-Fi. */
export function assertSecureUrl(url) {
  if (!url || url.startsWith('/') || url.startsWith('https://')) return url;
  if (/^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?(\/|$)/.test(url)) return url;
  throw new ApiError(`Refused insecure address: ${url} (use https).`);
}

export async function http(path, { base = API_URL, method = 'GET', body, headers = {}, timeout = 8000, retries = 0, onRetry } = {}) {
  const url = base + path;
  assertSecureUrl(url);
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, {
        method, signal: controller.signal, cache: 'no-store',
        headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = res.status === 304 || res.status === 204 ? null : await res.json().catch(() => null);
      if (!res.ok && res.status !== 304) {
        const retryAfter = res.headers.get('Retry-After');
        throw Object.assign(new ApiError(`${res.status} ${MEANING[res.status] || 'Error'}: ${data?.error || res.statusText}`, res.status), { retryAfter });
      }
      return { status: res.status, data, headers: res.headers };
    } catch (e) {
      const error = e instanceof ApiError ? e
        : new ApiError(e.name === 'AbortError' ? `Timed out after ${timeout} ms.` : 'Network error: the request was blocked or the server is unreachable.');
      // Only temporary problems are worth another try.
      if (attempt >= retries || (error.status && error.status < 500)) throw error;
      if (onRetry) onRetry(attempt + 1, error);
      await new Promise((done) => setTimeout(done, 300 * 2 ** attempt));
    } finally {
      clearTimeout(timer);
    }
  }
}
