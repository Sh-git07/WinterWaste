import { describe, expect, it } from 'vitest';
import { MAX_PICKUP_WINDOW_HOURS, validateSafetyWindow } from '../domain/safety';

describe('food-safety pickup window validation', () => {
  const now = new Date('2026-12-19T18:00:00.000Z');
  const preparedAt = '2026-12-19T17:30:00.000Z';

  it('exposes exact max window constants', () => {
    expect(MAX_PICKUP_WINDOW_HOURS).toEqual({
      hot_meal: 2,
      packaged: 24,
      bakery: 12,
      raw_produce: 48,
    });
  });

  it('accepts hot_meal within 2h of preparedAt', () => {
    const res = validateSafetyWindow('hot_meal', preparedAt, '2026-12-19T19:30:00.000Z', now);
    expect(res.valid).toBe(true);
    expect(res.windowMinutes).toBe(120);
  });

  it('rejects hot_meal beyond 2h of preparedAt', () => {
    const res = validateSafetyWindow('hot_meal', preparedAt, '2026-12-19T19:31:00.000Z', now);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('2h');
  });

  it('accepts bakery at 12h and rejects at 13h', () => {
    expect(validateSafetyWindow('bakery', preparedAt, '2026-12-20T05:30:00.000Z', now).valid).toBe(true);
    expect(validateSafetyWindow('bakery', preparedAt, '2026-12-20T06:30:00.000Z', now).valid).toBe(false);
  });

  it('accepts packaged at 24h and raw_produce at 48h, rejecting longer', () => {
    expect(validateSafetyWindow('packaged', preparedAt, '2026-12-20T17:30:00.000Z', now).valid).toBe(true);
    expect(validateSafetyWindow('packaged', preparedAt, '2026-12-20T18:30:00.000Z', now).valid).toBe(false);
    expect(validateSafetyWindow('raw_produce', preparedAt, '2026-12-21T17:30:00.000Z', now).valid).toBe(true);
    expect(validateSafetyWindow('raw_produce', preparedAt, '2026-12-21T18:30:00.000Z', now).valid).toBe(false);
  });

  it('rejects past deadline or preparedAt in the future', () => {
    expect(validateSafetyWindow('hot_meal', preparedAt, '2026-12-19T17:59:00.000Z', now).valid).toBe(false);
    expect(
      validateSafetyWindow('hot_meal', '2026-12-19T19:00:00.000Z', '2026-12-19T20:00:00.000Z', now).valid
    ).toBe(false);
  });
});
