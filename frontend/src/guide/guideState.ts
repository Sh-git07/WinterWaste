export interface GuideUiState {
  open: boolean;
  introDismissed: boolean;
  showPulseDot: boolean;
}

export type GuideUiEvent =
  | { type: 'TOGGLE' }
  | { type: 'CLOSE'; fromAction?: boolean }
  | { type: 'ROUTE_CHANGE'; pathname: string }
  | { type: 'LOGOUT' }
  | { type: 'ESCAPE' }
  | { type: 'OUTSIDE_TAP' }
  | { type: 'DISMISS_INTRO' };

export const INTRO_DISMISSED_KEY = 'winterwaste_guide_intro_dismissed';

export function createInitialGuideState(introDismissedFromStorage: boolean): GuideUiState {
  // Never restore `open` from storage on page load; always start closed.
  return {
    open: false,
    introDismissed: introDismissedFromStorage,
    showPulseDot: false,
  };
}

export function shouldShowIntroBubble(state: GuideUiState, pathname: string): boolean {
  return !state.open && !state.introDismissed && pathname === '/';
}

export function isAuthRoute(pathname: string): boolean {
  return pathname === '/login' || pathname === '/register';
}

export function guideUiReducer(state: GuideUiState, event: GuideUiEvent): GuideUiState {
  switch (event.type) {
    case 'TOGGLE': {
      const nextOpen = !state.open;
      return {
        open: nextOpen,
        introDismissed: true,
        showPulseDot: nextOpen ? false : state.showPulseDot,
      };
    }
    case 'CLOSE':
      return {
        ...state,
        open: false,
        showPulseDot: event.fromAction ? true : state.showPulseDot,
      };
    case 'ROUTE_CHANGE':
      return {
        ...state,
        open: false,
        // Keep pulsing dot if user just navigated from an action, unless entering auth pages
        showPulseDot: isAuthRoute(event.pathname) ? false : state.showPulseDot,
      };
    case 'LOGOUT':
    case 'ESCAPE':
    case 'OUTSIDE_TAP':
      return {
        ...state,
        open: false,
      };
    case 'DISMISS_INTRO':
      return {
        ...state,
        introDismissed: true,
      };
  }
}
