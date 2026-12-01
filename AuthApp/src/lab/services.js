// Configuration of external services, kept in one place.
// (Never put a secret API key in a mobile app: keep secrets on your own server.)
import { http } from './http';

export const SERVICES = {
  directory: { name: 'JSONPlaceholder', baseUrl: 'https://jsonplaceholder.typicode.com', timeout: 5000 },
};

const FALLBACK = [{ id: 0, name: 'Offline sample user', email: 'sample@example.com' }];

export async function loadDirectory() {
  const service = SERVICES.directory;
  try {
    const { data } = await http('/users', { base: service.baseUrl, timeout: service.timeout, retries: 1 });
    return { users: data.slice(0, 4), note: `Loaded from ${service.name}` };
  } catch (e) {
    return { users: FALLBACK, note: `${service.name} unavailable (${e.message}) Showing a fallback.` };
  }
}
