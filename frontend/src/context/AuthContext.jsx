import React, { createContext, useContext, useEffect, useState } from 'react';
import { AuthAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('agriconnect_user');
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('agriconnect_token'));
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await AuthAPI.me();
        if (active) {
          setUser(me);
          localStorage.setItem('agriconnect_user', JSON.stringify(me));
        }
      } catch {
        if (active) {
          localStorage.removeItem('agriconnect_token');
          localStorage.removeItem('agriconnect_user');
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const setSession = (authData) => {
    localStorage.setItem('agriconnect_token', authData.access_token);
    localStorage.setItem('agriconnect_user', JSON.stringify(authData.user));
    setToken(authData.access_token);
    setUser(authData.user);
  };

  const refreshUser = async () => {
    if (!token) return null;
    const me = await AuthAPI.me();
    setUser(me);
    localStorage.setItem('agriconnect_user', JSON.stringify(me));
    return me;
  };

  const logout = () => {
    localStorage.removeItem('agriconnect_token');
    localStorage.removeItem('agriconnect_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, setSession, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
