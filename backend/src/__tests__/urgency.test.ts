import { describe, expect, it } from 'vitest';
import { computeUrgency, formatCountdown, getEffectiveStatus } from '../domain/urgency';

describe('urgency and lazy expiry', () => {
  const preparedAt = '2026-12-19T18:00:00.000Z';
  const deadline2h = '2026-12-19T20:00:00.000Z';

  it('returns GREEN when >50% of window remains and >=30 min left', () => {
    const now = new Date('2026-12-19T18:40:00.000Z'); // 80m of 120m left (66.7%)
    const u = computeUrgency(preparedAt, deadline2h, 'AVAILABLE', now);
    expect(u.level).toBe('GREEN');
    expect(u.label).toBe('Pick up within 1h 20m');
  });

  it('returns YELLOW when <=50% and >20% and >=30 min left', () => {
    const now = new Date('2026-12-19T19:10:00.000Z'); // 50m of 120m left (41.7%)
    const u = computeUrgency(preparedAt, deadline2h, 'AVAILABLE', now);
    expect(u.level).toBe('YELLOW');
    expect(u.label).toBe('Pick up within 50m');
  });

  it('returns RED when <=20% of window remains', () => {
    const deadline10h = '2026-12-20T04:00:00.000Z';
    const now = new Date('2026-12-20T02:30:00.000Z'); // 90m of 600m left (15%)
    const u = computeUrgency(preparedAt, deadline10h, 'AVAILABLE', now);
    expect(u.level).toBe('RED');
  });

  it('returns RED when <30 min remain even if >20% of a short window', () => {
    const shortDeadline = '2026-12-19T18:50:00.000Z'; // 50m total
    const now = new Date('2026-12-19T18:25:00.000Z'); // 25m left (50%, but <30m!)
    const u = computeUrgency(preparedAt, shortDeadline, 'AVAILABLE', now);
    expect(u.level).toBe('RED');
  });

  it('returns EXPIRED when deadline has passed while AVAILABLE', () => {
    const now = new Date('2026-12-19T20:05:00.000Z');
    expect(getEffectiveStatus('AVAILABLE', deadline2h, now)).toBe('EXPIRED');
    expect(computeUrgency(preparedAt, deadline2h, 'AVAILABLE', now).level).toBe('EXPIRED');
  });

  it('does not lazily expire donations already CLAIMED or COMPLETED', () => {
    const now = new Date('2026-12-19T22:00:00.000Z');
    expect(getEffectiveStatus('CLAIMED', deadline2h, now)).toBe('CLAIMED');
    expect(getEffectiveStatus('COMPLETED', deadline2h, now)).toBe('COMPLETED');
  });

  it('formats countdown cleanly', () => {
    expect(formatCountdown(80)).toBe('Pick up within 1h 20m');
    expect(formatCountdown(60)).toBe('Pick up within 1h');
    expect(formatCountdown(25)).toBe('Pick up within 25m');
    expect(formatCountdown(0)).toBe('Expired');
  });
});
