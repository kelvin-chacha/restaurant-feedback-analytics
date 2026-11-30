import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import client, { initializeCsrf } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const clearUser = () => {
      if (active) setUser(null);
    };
    window.addEventListener('auth:unauthorized', clearUser);

    initializeCsrf()
      .then(() => client.get('/api/auth/me/', { skipLoginRedirect: true }))
      .then((response) => {
        if (active) setUser(response.data);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener('auth:unauthorized', clearUser);
    };
  }, []);

  const login = useCallback((_legacyToken, userData) => {
    setUser(userData || _legacyToken);
  }, []);

  const logout = useCallback(async () => {
    try {
      await client.post('/api/auth/logout/');
    } catch (error) {
      if (error.response?.status !== 401) throw error;
    } finally {
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((nextUser) => setUser(nextUser), []);
  const token = user ? 'session' : null;

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
