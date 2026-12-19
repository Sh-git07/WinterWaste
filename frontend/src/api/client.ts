import axios from 'axios';
import i18n from '../i18n';

export const TOKEN_KEY = 'winterwaste_token';
export const SESSION_EXPIRED_EVENT = 'winterwaste:session-expired';

export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? '';
      const isAuthEntry = url.includes('/auth/login') || url.includes('/auth/register');
      if (!isAuthEntry && localStorage.getItem(TOKEN_KEY)) {
        localStorage.removeItem(TOKEN_KEY);
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

export interface ApiErrorBody {
  error?: string;
  code?: string;
  remainingAttempts?: number;
  lockedUntil?: string;
  retryAfter?: number;
}

export function getApiErrorMessage(err: unknown, fallback?: string): string {
  const defaultFallback = fallback || i18n.t('common.genericError');
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) {
      return i18n.t('common.networkError');
    }
    const code = err.response.data?.code;
    if (code && i18n.exists(`errors.${code}`)) {
      return i18n.t(`errors.${code}`, {
        remaining: err.response.data?.remainingAttempts,
        retryAfter: err.response.data?.retryAfter,
      });
    }
    return err.response?.data?.error || err.message || defaultFallback;
  }
  if (err instanceof Error) return err.message;
  return defaultFallback;
}
