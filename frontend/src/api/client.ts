import axios from 'axios';
import i18n from '../i18n';
import {
  formatLockCountdown,
  mapCollectError,
  type ApiErrorBody,
  type CollectErrorInfo,
} from './collectError';

export { formatLockCountdown, type ApiErrorBody, type CollectErrorInfo };

export const TOKEN_KEY = 'winterwaste_token';
export const SESSION_EXPIRED_EVENT = 'winterwaste:session-expired';

const rawApiUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const apiBaseUrl = rawApiUrl ? `${rawApiUrl.replace(/\/+$/, '')}/api` : '/api';

export const api = axios.create({
  baseURL: apiBaseUrl,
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

export function parseCollectError(err: unknown, fallback?: string): CollectErrorInfo {
  return mapCollectError(err, {
    wrongCode: (remaining) => i18n.t('volunteer.wrongCode', { remaining }),
    lockedCountdown: (time) => i18n.t('volunteer.lockedCountdown', { time }),
    consumed: () => i18n.t('errors.PICKUP_CODE_CONSUMED'),
    networkError: () => i18n.t('common.networkError'),
    fallbackError: (serverMsg) => serverMsg || fallback || i18n.t('common.genericError'),
  });
}
