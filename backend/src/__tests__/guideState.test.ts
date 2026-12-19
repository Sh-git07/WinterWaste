import { describe, expect, it } from 'vitest';
import {
  createInitialGuideState,
  guideUiReducer,
  isAuthRoute,
  shouldShowIntroBubble,
} from '../../../frontend/src/guide/guideState';

describe('Winter Guide open/close & route state', () => {
  it('always starts closed on page load and remembers only introDismissed', () => {
    const fresh = createInitialGuideState(false);
    expect(fresh.open).toBe(false);
    expect(fresh.introDismissed).toBe(false);
    expect(fresh.showPulseDot).toBe(false);

    const returning = createInitialGuideState(true);
    expect(returning.open).toBe(false);
    expect(returning.introDismissed).toBe(true);
  });

  it('shows intro bubble ONLY on landing page (/) when closed and not dismissed', () => {
    const state = createInitialGuideState(false);
    expect(shouldShowIntroBubble(state, '/')).toBe(true);
    expect(shouldShowIntroBubble(state, '/login')).toBe(false);
    expect(shouldShowIntroBubble(state, '/register')).toBe(false);
    expect(shouldShowIntroBubble(state, '/donor')).toBe(false);

    const dismissed = guideUiReducer(state, { type: 'DISMISS_INTRO' });
    expect(shouldShowIntroBubble(dismissed, '/')).toBe(false);
  });

  it('closes on route change, Escape, outside tap, and logout', () => {
    const opened = guideUiReducer(createInitialGuideState(false), { type: 'TOGGLE' });
    expect(opened.open).toBe(true);
    expect(opened.introDismissed).toBe(true);

    expect(guideUiReducer(opened, { type: 'ROUTE_CHANGE', pathname: '/donor' }).open).toBe(false);
    expect(guideUiReducer(opened, { type: 'ESCAPE' }).open).toBe(false);
    expect(guideUiReducer(opened, { type: 'OUTSIDE_TAP' }).open).toBe(false);
    expect(guideUiReducer(opened, { type: 'LOGOUT' }).open).toBe(false);
  });

  it('shows pulsing dot when closed via Next best action and clears it on reopen', () => {
    const opened = guideUiReducer(createInitialGuideState(true), { type: 'TOGGLE' });
    const afterAction = guideUiReducer(opened, { type: 'CLOSE', fromAction: true });
    expect(afterAction.open).toBe(false);
    expect(afterAction.showPulseDot).toBe(true);

    const afterNav = guideUiReducer(afterAction, { type: 'ROUTE_CHANGE', pathname: '/donor' });
    expect(afterNav.open).toBe(false);
    expect(afterNav.showPulseDot).toBe(true);

    const reopened = guideUiReducer(afterNav, { type: 'TOGGLE' });
    expect(reopened.open).toBe(true);
    expect(reopened.showPulseDot).toBe(false);
  });

  it('identifies /login and /register as auth routes', () => {
    expect(isAuthRoute('/login')).toBe(true);
    expect(isAuthRoute('/register')).toBe(true);
    expect(isAuthRoute('/donor')).toBe(false);
    expect(isAuthRoute('/')).toBe(false);
  });
});
