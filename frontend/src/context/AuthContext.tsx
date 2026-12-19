import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { api, SESSION_EXPIRED_EVENT, TOKEN_KEY } from '../api/client';

export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'admin';

export interface UserProfile {
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  lat: number;
  lng: number;
  area: string;
  nightShelter: boolean;
  capacityPerDay?: number;
  dietPrefs: string[];
  createdAt: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: 'donor' | 'ngo' | 'volunteer';
  localityId: string;
  nightShelter?: boolean;
  capacityPerDay?: number;
  dietPrefs?: string[];
  inviteCode?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  apiDown: boolean;
  sessionMessage: string | null;
  clearSessionMessage: () => void;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [apiDown, setApiDown] = useState<boolean>(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const clearSessionMessage = useCallback(() => setSessionMessage(null), []);

  const refreshMe = useCallback(async () => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) {
      setUser(null);
      setApiDown(false);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<{ user: UserProfile }>('/auth/me');
      setUser(data.user);
      setToken(stored);
      setApiDown(false);
    } catch (err) {
      // Only clear the session on explicit 401; preserve token if API is temporarily down / 5xx.
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        clearSession();
        setSessionMessage('Your session has expired. Please sign in again.');
        setApiDown(false);
      } else {
        setApiDown(true);
      }
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const onExpired = () => {
      clearSession();
      setSessionMessage('Your session has expired. Please sign in again.');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ token: string; user: UserProfile }>('/auth/login', {
      email,
      password,
    });
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setApiDown(false);
    setSessionMessage(null);
    return data.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const { data } = await api.post<{ token: string; user: UserProfile }>('/auth/register', payload);
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setApiDown(false);
    setSessionMessage(null);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setApiDown(false);
    setSessionMessage(null);
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        apiDown,
        sessionMessage,
        clearSessionMessage,
        login,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
