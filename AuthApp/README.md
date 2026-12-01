# AuthApp: user authentication in React Native

## Run in the web browser (nothing to install except Node.js)
1. Double-click `START-APP.bat` (or run `node server/server.js` in this folder).
2. Open **http://localhost:3000**. Keep the black window open while you use the app.

No real e-mail is sent. Press "Demo: open e-mail inbox" in the app, or read the code in the server window.

## Where each homework topic is
| Topic | In the app | In the code |
|---|---|---|
| Managing user authentication | whole app | `src/AuthContext.js` |
| Identification | log in with e-mail or user ID (AUTH-0001) | `identify()` in `server/server.js` |
| Authorization | Home > "Who are you, and what may you do?" (403 for wrong role) | `requireRole()`, `/api/records/*`, `/api/admin/users` |
| Authentication | Log in screen | `POST /api/login` (scrypt password hashes) |
| Verification | 6-digit e-mail code after registering | `/api/verify`, `/api/resend` |
| Authentication methods | password, e-mail code, authenticator code, backup code | `src/screens/AuthScreens.js` |
| AsyncStorage / SecureStore | Home > "What is stored on this device" | `src/storage.js`, `src/storage.web.js` |
| Token-based authentication | Home screen (JWT, expiry, refresh) | `src/api.js`, `server/server.js` |
| Two-factor authentication | Security tab (TOTP + backup codes) | `/api/2fa/*`, `/api/login/2fa` |
| Registration and account management | Create account; Account tab; Forgot password | `/api/register`, `/api/me*`, `/api/password/*` |
| Session management | Sessions tab; auto log in; 30 min idle timeout | `/api/sessions*`, `/api/refresh` |

## Exercises from the slides (Exercises tab)
| Exercise | Code |
|---|---|
| Stack navigation (push and pop) | `src/screens/Exercises.js`, `src/exercises/Shop.js` |
| Forms 1 to 8 | `src/forms/` |
| HTTP class exercises 1 to 8 (API lab) | `src/lab/`, `/api/lab/*` in `server/server.js` |

## Test data
Ready-made accounts and values for every screen are in `TEST-DATA.md` (accounts come from `server/seed.json`).

## Five-minute demo for your teacher
1. Create an account, then verify it with the demo inbox.
2. Log in. On Home, watch the access token expire (2 minutes) and press "Call protected API".
3. Refresh the browser page: you stay logged in.
4. Security tab: set up 2FA (Google Authenticator, or the demo button). Save a backup code.
5. Log out and log in again: the second step appears.
6. Open the app in a second browser, log in, then end that session from the Sessions tab.

## Run on a phone with Expo (needs internet; not tested yet)
1. `npx create-expo-app@latest AuthPhone --template blank`
2. Copy `App.js` and the `src` folder into `AuthPhone` (replace `App.js`).
3. `cd AuthPhone` then `npx expo install expo-secure-store @react-native-async-storage/async-storage expo-document-picker @react-navigation/native @react-navigation/native-stack react-native-screens react-native-safe-area-context`
4. Put your computer's Wi-Fi IP address in `src/config.js`.
5. Start the server so the phone can reach it (PowerShell): `$env:HOST="0.0.0.0"; node server/server.js`
   Codes then appear only in the server window.
6. `npx expo start`, and scan the QR code with Expo Go (same Wi-Fi).

## Notes
- The web build uses `web/react-native-shim.js` and `web/react-navigation-shim.js`, small stand-ins for `react-native-web` and React Navigation.
- After changing `server/server.js`, close the server window and start it again.
- This is a learning project: it uses a JSON file as its database, plain HTTP, and no real e-mail service.
  A real app needs a database, HTTPS, an e-mail provider, and (on web) an HttpOnly cookie for the refresh token.
