import { describe, expect, it } from 'vitest';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import {
  checkRateLimit,
  extractClientIp,
  REGISTER_LIMIT_PER_HOUR,
  REGISTER_WINDOW_SECONDS,
  USER_WRITE_LIMIT_PER_MIN,
  USER_WRITE_WINDOW_SECONDS,
  type RateLimitCounterStore,
} from '../services/rateLimit';

function createMemoryRateStore(): RateLimitCounterStore {
  const counts = new Map<string, number>();
  return {
    async increment({ pk, sk }) {
      const k = `${pk}|${sk}`;
      const next = (counts.get(k) ?? 0) + 1;
      counts.set(k, next);
      return next;
    },
  };
}

describe('rate limiting with DynamoDB TTL buckets', () => {
  it('extracts IP in priority order: CF-Connecting-IP > X-Forwarded-For > sourceIp', () => {
    const baseEvent = {
      headers: {
        'x-forwarded-for': '203.0.113.5, 10.0.0.1',
        'cf-connecting-ip': '198.51.100.7',
      },
      requestContext: { http: { sourceIp: '127.0.0.1' } },
    } as unknown as APIGatewayProxyEventV2;
    expect(extractClientIp(baseEvent)).toBe('198.51.100.7');

    const xffOnly = {
      headers: { 'X-Forwarded-For': '203.0.113.9, 10.0.0.2' },
      requestContext: { http: { sourceIp: '127.0.0.1' } },
    } as unknown as APIGatewayProxyEventV2;
    expect(extractClientIp(xffOnly)).toBe('203.0.113.9');

    const sourceOnly = {
      headers: {},
      requestContext: { http: { sourceIp: '192.0.2.4' } },
    } as unknown as APIGatewayProxyEventV2;
    expect(extractClientIp(sourceOnly)).toBe('192.0.2.4');
  });

  it('allows up to 30 user writes/min and blocks the 31st with retryAfter', async () => {
    const store = createMemoryRateStore();
    const nowMs = Date.parse('2026-12-19T12:00:15.000Z');

    for (let i = 1; i <= USER_WRITE_LIMIT_PER_MIN; i++) {
      const res = await checkRateLimit(store, {
        scope: 'USER_WRITE',
        identifier: 'user-1',
        maxRequests: USER_WRITE_LIMIT_PER_MIN,
        windowSeconds: USER_WRITE_WINDOW_SECONDS,
        nowMs,
      });
      expect(res.allowed).toBe(true);
    }

    const over = await checkRateLimit(store, {
      scope: 'USER_WRITE',
      identifier: 'user-1',
      maxRequests: USER_WRITE_LIMIT_PER_MIN,
      windowSeconds: USER_WRITE_WINDOW_SECONDS,
      nowMs,
    });
    expect(over.allowed).toBe(false);
    expect(over.retryAfterSeconds).toBe(45);

    // Next minute bucket resets
    const nextMin = await checkRateLimit(store, {
      scope: 'USER_WRITE',
      identifier: 'user-1',
      maxRequests: USER_WRITE_LIMIT_PER_MIN,
      windowSeconds: USER_WRITE_WINDOW_SECONDS,
      nowMs: nowMs + 60_000,
    });
    expect(nextMin.allowed).toBe(true);
  });

  it('allows up to 10 registrations/hour per IP and blocks the 11th', async () => {
    const store = createMemoryRateStore();
    const nowMs = Date.parse('2026-12-19T12:10:00.000Z');

    for (let i = 1; i <= REGISTER_LIMIT_PER_HOUR; i++) {
      const res = await checkRateLimit(store, {
        scope: 'REG',
        identifier: '198.51.100.1',
        maxRequests: REGISTER_LIMIT_PER_HOUR,
        windowSeconds: REGISTER_WINDOW_SECONDS,
        nowMs,
      });
      expect(res.allowed).toBe(true);
    }

    const over = await checkRateLimit(store, {
      scope: 'REG',
      identifier: '198.51.100.1',
      maxRequests: REGISTER_LIMIT_PER_HOUR,
      windowSeconds: REGISTER_WINDOW_SECONDS,
      nowMs,
    });
    expect(over.allowed).toBe(false);
    expect(over.retryAfterSeconds).toBeGreaterThan(0);
    expect(over.retryAfterSeconds).toBeLessThanOrEqual(3600);
  });
});
