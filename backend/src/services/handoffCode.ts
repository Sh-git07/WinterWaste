import crypto from 'node:crypto';
import type { DeliveryItem } from '../domain/types';

export const MAX_PICKUP_CODE_ATTEMPTS = 3;
export const PICKUP_CODE_LOCK_MS = 5 * 60 * 1000; // 5 minutes

export function generatePickupCode(): string {
  return crypto.randomInt(1000, 10000).toString();
}

export function sanitizeDeliveryForRole(
  delivery: DeliveryItem | null | undefined,
  role: string,
  callerUserId: string,
  donorId: string
): Omit<DeliveryItem, 'pickupCode'> & { pickupCode?: string } | null {
  if (!delivery) return null;
  const { pickupCode, ...safe } = delivery;
  // ONLY the owning donor may ever receive the pickupCode (and only while unconsumed).
  if (role === 'donor' && callerUserId === donorId && pickupCode && !delivery.pickupCodeConsumed) {
    return { ...safe, pickupCode };
  }
  return safe;
}

export function evaluatePickupCodeAttempt(args: {
  expectedCode?: string;
  consumed?: boolean;
  submittedCode: string;
  currentAttempts?: number;
  lockedUntil?: string;
  now?: Date;
}):
  | { ok: true }
  | {
      ok: false;
      statusCode: 400 | 409 | 423;
      code: 'PICKUP_CODE_LOCKED' | 'INVALID_PICKUP_CODE' | 'PICKUP_CODE_CONSUMED';
      remainingAttempts?: number;
      lockedUntil?: string;
      nextAttempts?: number;
    } {
  const now = args.now ?? new Date();
  const nowMs = now.getTime();

  if (args.consumed || !args.expectedCode) {
    return { ok: false, statusCode: 409, code: 'PICKUP_CODE_CONSUMED' };
  }

  let attempts = args.currentAttempts ?? 0;
  if (args.lockedUntil) {
    const lockMs = Date.parse(args.lockedUntil);
    if (!Number.isNaN(lockMs) && lockMs > nowMs) {
      return {
        ok: false,
        statusCode: 423,
        code: 'PICKUP_CODE_LOCKED',
        remainingAttempts: 0,
        lockedUntil: args.lockedUntil,
      };
    }
    // Lock expired -> reset attempts counter
    attempts = 0;
  }

  const submitted = args.submittedCode.trim();
  const expectedBuf = Buffer.from(args.expectedCode, 'utf8');
  const submittedBuf = Buffer.from(submitted, 'utf8');
  const matches =
    expectedBuf.length === submittedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, submittedBuf);

  if (matches) {
    return { ok: true };
  }

  const nextAttempts = attempts + 1;
  if (nextAttempts >= MAX_PICKUP_CODE_ATTEMPTS) {
    const lockedUntil = new Date(nowMs + PICKUP_CODE_LOCK_MS).toISOString();
    return {
      ok: false,
      statusCode: 400,
      code: 'PICKUP_CODE_LOCKED',
      remainingAttempts: 0,
      lockedUntil,
      nextAttempts,
    };
  }

  return {
    ok: false,
    statusCode: 400,
    code: 'INVALID_PICKUP_CODE',
    remainingAttempts: MAX_PICKUP_CODE_ATTEMPTS - nextAttempts,
    nextAttempts,
  };
}
