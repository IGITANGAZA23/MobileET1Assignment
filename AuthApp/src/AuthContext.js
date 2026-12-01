// Session management: one place that knows who is logged in.
import React, { createContext, useContext, useEffect, useState } from 'react';
import { authed, clearTokens, refreshSession, saveTokens, setSessionEndHandler } from './api';
import { prefs } from './storage';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setSessionEndHandler((message) => { setUser(null); setNotice(message); });
    // Restore the previous session when the app starts.
    refreshSession()
      .then((restored) => restored && setUser(restored))
      .catch((e) => setNotice(e.message))
      .finally(() => setLoading(false));
  }, []);

  const signIn = async (data) => {
    await saveTokens(data);
    await prefs.set('lastEmail', data.user.email);
    setNotice('');
    setUser(data.user);
  };

  const signOut = async (message = 'You are logged out.') => {
    try { await authed('POST', '/api/logout'); } catch (e) { /* already gone */ }
    await clearTokens();
    setNotice(message);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, notice, setNotice, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
