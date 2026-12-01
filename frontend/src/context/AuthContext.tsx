import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setStoredToken } from '../lib/api';
import type { PublicConfig, User } from '../types';
import { BRAND_CONFIG } from '../config/brand';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  config: PublicConfig;
  refreshConfig: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_CONFIG: PublicConfig = {
  brandName: BRAND_CONFIG.name,
  tagline: BRAND_CONFIG.tagline,
  sampleTaxRate: BRAND_CONFIG.defaultSampleTaxRate,
  taxDisclaimer: BRAND_CONFIG.taxDisclaimer,
  queueCapacity: 50,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<PublicConfig>(DEFAULT_CONFIG);

  const refreshConfig = useCallback(async () => {
    try {
      const cfg = await apiRequest<PublicConfig>('/api/config/public');
      setConfig(cfg);
    } catch {
      // Keep fallback defaults if offline
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [meRes, cfgRes] = await Promise.all([
          apiRequest<{ user: User | null }>('/api/auth/me'),
          apiRequest<PublicConfig>('/api/config/public').catch(() => DEFAULT_CONFIG),
        ]);
        if (active) {
          setUser(meRes.user);
          setConfig(cfgRes);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, config, refreshConfig, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
