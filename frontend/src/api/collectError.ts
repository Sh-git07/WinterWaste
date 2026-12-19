export interface ApiErrorBody {
  error?: string;
  code?: string;
  remainingAttempts?: number;
  lockedUntil?: string;
  retryAfter?: number;
}

export interface CollectErrorInfo {
  kind: 'wrong_code' | 'locked' | 'consumed' | 'network' | 'other';
  message: string;
  remainingAttempts?: number;
  lockedUntil?: string;
}

export function formatLockCountdown(lockedUntilIso: string, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.ceil((Date.parse(lockedUntilIso) - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface CollectTranslator {
  wrongCode: (remaining: number) => string;
  lockedCountdown: (time: string) => string;
  consumed: () => string;
  networkError: () => string;
  fallbackError: (serverMsg?: string) => string;
}

interface HttpLikeError {
  isAxiosError?: boolean;
  message?: string;
  response?: {
    status?: number;
    data?: ApiErrorBody;
  };
}

export function mapCollectError(
  err: unknown,
  tr: CollectTranslator,
  nowMs: number = Date.now()
): CollectErrorInfo {
  const e = err as HttpLikeError | undefined;
  const looksLikeAxios = Boolean(e && typeof e === 'object' && ('isAxiosError' in e || 'response' in e));

  if (looksLikeAxios) {
    if (!e?.response) {
      return { kind: 'network', message: tr.networkError() };
    }
    const { status, data } = e.response;
    if (status === 423 || data?.code === 'PICKUP_CODE_LOCKED') {
      const lockedUntil = data?.lockedUntil;
      const time = lockedUntil ? formatLockCountdown(lockedUntil, nowMs) : '5:00';
      return {
        kind: 'locked',
        message: tr.lockedCountdown(time),
        lockedUntil,
      };
    }
    if (data?.code === 'INVALID_PICKUP_CODE') {
      const remaining = typeof data.remainingAttempts === 'number' ? data.remainingAttempts : 0;
      return {
        kind: 'wrong_code',
        message: tr.wrongCode(remaining),
        remainingAttempts: remaining,
      };
    }
    if (data?.code === 'PICKUP_CODE_CONSUMED') {
      return {
        kind: 'consumed',
        message: tr.consumed(),
      };
    }
    return {
      kind: 'other',
      message: tr.fallbackError(data?.error || e.message),
    };
  }

  return {
    kind: 'other',
    message: tr.fallbackError(err instanceof Error ? err.message : undefined),
  };
}
