import { describe, expect, it } from 'vitest';
import {
  evaluatePickupCodeAttempt,
  generatePickupCode,
  MAX_PICKUP_CODE_ATTEMPTS,
  PICKUP_CODE_LOCK_MS,
  sanitizeDeliveryForRole,
} from '../services/handoffCode';
import type { DeliveryItem } from '../domain/types';

describe('pickup handoff code', () => {
  const baseDelivery: DeliveryItem = {
    PK: 'DONATION#d1',
    SK: 'DELIVERY',
    GSI2PK: 'OWNER#vol-1',
    GSI2SK: '2026-12-19T12:00:00.000Z',
    donationId: 'd1',
    volunteerId: 'vol-1',
    volunteerName: 'Aarav',
    assignedAt: '2026-12-19T12:00:00.000Z',
    pickupCode: '4827',
    pickupCodeConsumed: false,
    pickupCodeAttempts: 0,
  };

  it('generates 4-digit numeric codes with node:crypto', () => {
    for (let i = 0; i < 50; i++) {
      const code = generatePickupCode();
      expect(code).toMatch(/^\d{4}$/);
      expect(Number(code)).toBeGreaterThanOrEqual(1000);
      expect(Number(code)).toBeLessThanOrEqual(9999);
    }
  });

  it('exposes pickupCode ONLY to the owning donor while unconsumed', () => {
    expect(sanitizeDeliveryForRole(baseDelivery, 'donor', 'donor-1', 'donor-1')?.pickupCode).toBe('4827');
    expect(sanitizeDeliveryForRole(baseDelivery, 'donor', 'donor-2', 'donor-1')?.pickupCode).toBeUndefined();
    expect(sanitizeDeliveryForRole(baseDelivery, 'volunteer', 'vol-1', 'donor-1')?.pickupCode).toBeUndefined();
    expect(sanitizeDeliveryForRole(baseDelivery, 'ngo', 'ngo-1', 'donor-1')?.pickupCode).toBeUndefined();
    expect(sanitizeDeliveryForRole(baseDelivery, 'admin', 'admin-1', 'donor-1')?.pickupCode).toBeUndefined();

    const consumed = { ...baseDelivery, pickupCodeConsumed: true };
    expect(sanitizeDeliveryForRole(consumed, 'donor', 'donor-1', 'donor-1')?.pickupCode).toBeUndefined();
  });

  it('accepts the right code and rejects wrong codes with remaining attempts', () => {
    const now = new Date('2026-12-19T12:00:00.000Z');
    expect(
      evaluatePickupCodeAttempt({
        expectedCode: '4827',
        submittedCode: '4827',
        currentAttempts: 0,
        now,
      })
    ).toEqual({ ok: true });

    const wrong1 = evaluatePickupCodeAttempt({
      expectedCode: '4827',
      submittedCode: '0000',
      currentAttempts: 0,
      now,
    });
    expect(wrong1.ok).toBe(false);
    if (!wrong1.ok) {
      expect(wrong1.statusCode).toBe(400);
      expect(wrong1.code).toBe('INVALID_PICKUP_CODE');
      expect(wrong1.remainingAttempts).toBe(MAX_PICKUP_CODE_ATTEMPTS - 1);
      expect(wrong1.nextAttempts).toBe(1);
    }
  });

  it('locks for 5 minutes on the 3rd wrong attempt', () => {
    const now = new Date('2026-12-19T12:00:00.000Z');
    const wrong3 = evaluatePickupCodeAttempt({
      expectedCode: '4827',
      submittedCode: '9999',
      currentAttempts: 2,
      now,
    });
    expect(wrong3.ok).toBe(false);
    if (!wrong3.ok) {
      expect(wrong3.code).toBe('PICKUP_CODE_LOCKED');
      expect(wrong3.remainingAttempts).toBe(0);
      expect(Date.parse(wrong3.lockedUntil!)).toBe(now.getTime() + PICKUP_CODE_LOCK_MS);
    }

    // While locked, even the correct code is rejected with 423
    const whileLocked = evaluatePickupCodeAttempt({
      expectedCode: '4827',
      submittedCode: '4827',
      currentAttempts: 3,
      lockedUntil: new Date(now.getTime() + 60_000).toISOString(),
      now,
    });
    expect(whileLocked.ok).toBe(false);
    if (!whileLocked.ok) {
      expect(whileLocked.statusCode).toBe(423);
      expect(whileLocked.code).toBe('PICKUP_CODE_LOCKED');
    }
  });

  it('resets attempts after the lock expires', () => {
    const now = new Date('2026-12-19T12:10:00.000Z');
    const expiredLock = '2026-12-19T12:05:00.000Z';

    const okAfter = evaluatePickupCodeAttempt({
      expectedCode: '4827',
      submittedCode: '4827',
      currentAttempts: 3,
      lockedUntil: expiredLock,
      now,
    });
    expect(okAfter).toEqual({ ok: true });

    const wrongAfter = evaluatePickupCodeAttempt({
      expectedCode: '4827',
      submittedCode: '1111',
      currentAttempts: 3,
      lockedUntil: expiredLock,
      now,
    });
    expect(wrongAfter.ok).toBe(false);
    if (!wrongAfter.ok) {
      expect(wrongAfter.code).toBe('INVALID_PICKUP_CODE');
      expect(wrongAfter.nextAttempts).toBe(1);
      expect(wrongAfter.remainingAttempts).toBe(2);
    }
  });

  it('rejects already-consumed pickup codes with 409', () => {
    const res = evaluatePickupCodeAttempt({
      expectedCode: undefined,
      consumed: true,
      submittedCode: '4827',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(409);
      expect(res.code).toBe('PICKUP_CODE_CONSUMED');
    }
  });
});
