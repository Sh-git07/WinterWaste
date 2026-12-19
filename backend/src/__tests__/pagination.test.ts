import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAGE_LIMIT,
  decodeAndValidateNextToken,
  encodeNextToken,
  MAX_PAGE_LIMIT,
  parsePageLimit,
} from '../lib/pagination';

describe('cursor pagination helpers', () => {
  it('defaults limit to 20 and caps values above 50', () => {
    expect(parsePageLimit(undefined)).toBe(DEFAULT_PAGE_LIMIT);
    expect(parsePageLimit('')).toBe(DEFAULT_PAGE_LIMIT);
    expect(parsePageLimit('10')).toBe(10);
    expect(parsePageLimit('100')).toBe(MAX_PAGE_LIMIT);
  });

  it('rejects non-positive or non-integer limits with 400', () => {
    expect(() => parsePageLimit('0')).toThrowError(/positive integer/);
    expect(() => parsePageLimit('-5')).toThrowError(/positive integer/);
    expect(() => parsePageLimit('abc')).toThrowError(/positive integer/);
    expect(() => parsePageLimit('12.5')).toThrowError(/positive integer/);
  });

  it('round-trips a valid cursor and validates partition ownership', () => {
    const key = {
      PK: 'DONATION#123',
      SK: 'META',
      GSI1PK: 'MKT#AVAILABLE',
      GSI1SK: '2026-12-19T18:00:00.000Z',
    };
    const token = encodeNextToken(key);
    expect(token).toBeTruthy();
    expect(decodeAndValidateNextToken(token!, { GSI1PK: 'MKT#AVAILABLE' })).toEqual(key);
  });

  it('rejects tampered or cross-owner nextToken with 400', () => {
    const otherOwnerKey = {
      PK: 'NOTIF#other-user',
      SK: '2026-12-19T18:00:00.000Z#abc',
    };
    const token = encodeNextToken(otherOwnerKey)!;
    expect(() => decodeAndValidateNextToken(token, { PK: 'NOTIF#caller-user' })).toThrowError(
      /does not belong/
    );
    expect(() => decodeAndValidateNextToken('not-valid-base64!!!', { PK: 'NOTIF#a' })).toThrowError();
    expect(() =>
      decodeAndValidateNextToken(Buffer.from('{"PK":"only-pk"}').toString('base64url'), { PK: 'only-pk' })
    ).toThrowError(/missing required/);
  });
});
