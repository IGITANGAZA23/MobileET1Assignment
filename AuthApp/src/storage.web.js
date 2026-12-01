// WEB version. Browsers have no SecureStore, so both use browser storage here.
// In a production web app the refresh token should live in an HttpOnly cookie.
function make(store, prefix, label) {
  return {
    label,
    get: async (key) => store().getItem(prefix + key),
    set: async (key, value) => store().setItem(prefix + key, value),
    remove: async (key) => store().removeItem(prefix + key),
  };
}
export const secure = make(() => window.localStorage, 'secure.', 'localStorage (web stand-in for SecureStore)');
export const prefs = make(() => window.localStorage, 'prefs.', 'localStorage (web version of AsyncStorage)');
