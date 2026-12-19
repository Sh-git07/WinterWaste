import { describe, expect, it } from 'vitest';
import en from '../../../frontend/src/locales/en.json';
import hi from '../../../frontend/src/locales/hi.json';
import {
  formatLockCountdown,
  mapCollectError,
  type CollectTranslator,
} from '../../../frontend/src/api/collectError';

function translatorFor(locale: typeof en): CollectTranslator {
  return {
    wrongCode: (remaining) => locale.volunteer.wrongCode.replace('{{remaining}}', String(remaining)),
    lockedCountdown: (time) => locale.volunteer.lockedCountdown.replace('{{time}}', time),
    consumed: () => locale.errors.PICKUP_CODE_CONSUMED,
    networkError: () => locale.common.networkError,
    fallbackError: (msg) => msg || locale.common.genericError,
  };
}

describe('volunteer collect error mapping (EN & HI)', () => {
  it('maps 400 INVALID_PICKUP_CODE with remainingAttempts in EN and HI', () => {
    const err = {
      isAxiosError: true,
      response: { status: 400, data: { code: 'INVALID_PICKUP_CODE', remainingAttempts: 2 } },
    };

    const enRes = mapCollectError(err, translatorFor(en));
    expect(enRes.kind).toBe('wrong_code');
    expect(enRes.remainingAttempts).toBe(2);
    expect(enRes.message).toBe('Wrong code. 2 attempt(s) left.');

    const hiRes = mapCollectError(err, translatorFor(hi));
    expect(hiRes.kind).toBe('wrong_code');
    expect(hiRes.remainingAttempts).toBe(2);
    expect(hiRes.message).toContain('गलत कोड');
    expect(hiRes.message).toContain('2');
  });

  it('maps 423 PICKUP_CODE_LOCKED with lockedUntil countdown', () => {
    const nowMs = Date.parse('2026-12-19T12:00:00.000Z');
    const lockedUntil = '2026-12-19T12:04:32.000Z';
    const err = {
      isAxiosError: true,
      response: { status: 423, data: { code: 'PICKUP_CODE_LOCKED', lockedUntil } },
    };

    const res = mapCollectError(err, translatorFor(en), nowMs);
    expect(res.kind).toBe('locked');
    expect(res.lockedUntil).toBe(lockedUntil);
    expect(res.message).toBe('Too many wrong attempts. Try again in 4:32.');
    expect(formatLockCountdown(lockedUntil, nowMs)).toBe('4:32');
  });

  it('maps consumed code (409) cleanly', () => {
    const err = {
      isAxiosError: true,
      response: { status: 409, data: { code: 'PICKUP_CODE_CONSUMED' } },
    };
    const res = mapCollectError(err, translatorFor(en));
    expect(res.kind).toBe('consumed');
    expect(res.message).toBe(en.errors.PICKUP_CODE_CONSUMED);
  });

  it('maps network error and 500 server error distinctly from wrong-code error', () => {
    const netErr = { isAxiosError: true, message: 'Network Error' };
    const netRes = mapCollectError(netErr, translatorFor(en));
    expect(netRes.kind).toBe('network');
    expect(netRes.message).not.toContain('Wrong code');
    expect(netRes.message).toContain('3000');

    const srvErr = {
      isAxiosError: true,
      response: { status: 500, data: { error: 'Internal server error' } },
    };
    const srvRes = mapCollectError(srvErr, translatorFor(en));
    expect(srvRes.kind).toBe('other');
    expect(srvRes.message).toBe('Internal server error');
  });
});
