import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../utils/api';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null);
  const [ready, setReady]   = useState(false);

  useEffect(() => {
    const u = localStorage.getItem('cxip_user');
    const t = localStorage.getItem('cxip_token');
    if (u && t) setUser(JSON.parse(u));
    setReady(true);
  }, []);

  const login = async (email, password) => {
    const r = await api.post('/api/auth/login', { email, password });
    localStorage.setItem('cxip_token', r.data.access_token);
    localStorage.setItem('cxip_user',  JSON.stringify(r.data.user));
    setUser(r.data.user);
    return r.data.user;
  };

  const signup = async (name, email, password) => {
    const r = await api.post('/api/auth/signup', { name, email, password });
    localStorage.setItem('cxip_token', r.data.access_token);
    localStorage.setItem('cxip_user',  JSON.stringify(r.data.user));
    setUser(r.data.user);
    return r.data.user;
  };

  const logout = () => {
    localStorage.removeItem('cxip_token');
    localStorage.removeItem('cxip_user');
    setUser(null);
  };

  return <Ctx.Provider value={{ user, ready, login, signup, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
