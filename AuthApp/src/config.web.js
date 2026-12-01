// WEB: same address as the page when served by server.js, otherwise (Expo web) port 3000.
export const API_URL = window.location.port === '3000' ? '' : 'http://localhost:3000';
const ua = navigator.userAgent;
const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'Browser';
export const DEVICE_NAME = `${browser} (web)`;
// A second address of the same server, used to demonstrate CORS.
export const OTHER_ORIGIN = window.location.hostname === 'localhost' ? 'http://127.0.0.1:3000' : 'http://localhost:3000';
