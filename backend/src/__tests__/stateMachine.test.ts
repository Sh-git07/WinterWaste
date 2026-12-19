import { describe, expect, it } from 'vitest';
import { assertTransition, canTransition } from '../domain/stateMachine';

describe('donation state machine transitions', () => {
  it('allows the full happy-path lifecycle', () => {
    expect(assertTransition('AVAILABLE', 'CLAIMED', 'ngo').ok).toBe(true);
    expect(assertTransition('CLAIMED', 'ASSIGNED', 'volunteer').ok).toBe(true);
    expect(assertTransition('ASSIGNED', 'COLLECTED', 'volunteer').ok).toBe(true);
    expect(assertTransition('COLLECTED', 'DELIVERED', 'volunteer').ok).toBe(true);
    expect(assertTransition('DELIVERED', 'COMPLETED', 'ngo').ok).toBe(true);
  });

  it('allows side exits only from AVAILABLE', () => {
    expect(assertTransition('AVAILABLE', 'CANCELLED', 'donor').ok).toBe(true);
    expect(canTransition('AVAILABLE', 'EXPIRED')).toBe(true);
    expect(canTransition('CLAIMED', 'CANCELLED')).toBe(false);
    expect(canTransition('ASSIGNED', 'EXPIRED')).toBe(false);
    expect(canTransition('DELIVERED', 'CANCELLED')).toBe(false);
  });

  it('rejects skipping states or moving backwards', () => {
    expect(assertTransition('AVAILABLE', 'DELIVERED').ok).toBe(false);
    expect(assertTransition('CLAIMED', 'COMPLETED').ok).toBe(false);
    expect(assertTransition('COMPLETED', 'AVAILABLE').ok).toBe(false);
    expect(assertTransition('CANCELLED', 'CLAIMED').ok).toBe(false);
    expect(assertTransition('EXPIRED', 'CLAIMED').ok).toBe(false);
  });

  it('enforces actor role permissions per transition', () => {
    const donorClaim = assertTransition('AVAILABLE', 'CLAIMED', 'donor');
    expect(donorClaim.ok).toBe(false);
    if (!donorClaim.ok) expect(donorClaim.statusCode).toBe(403);

    const ngoCollect = assertTransition('ASSIGNED', 'COLLECTED', 'ngo');
    expect(ngoCollect.ok).toBe(false);
    if (!ngoCollect.ok) expect(ngoCollect.statusCode).toBe(403);

    const volConfirm = assertTransition('DELIVERED', 'COMPLETED', 'volunteer');
    expect(volConfirm.ok).toBe(false);
    if (!volConfirm.ok) expect(volConfirm.statusCode).toBe(403);
  });
});
