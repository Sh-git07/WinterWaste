import type { UserRole } from '../lib/auth';
import type { DonationStatus } from './types';

export const ALLOWED_TRANSITIONS: Record<DonationStatus, DonationStatus[]> = {
  AVAILABLE: ['CLAIMED', 'CANCELLED', 'EXPIRED'],
  CLAIMED: ['ASSIGNED'],
  ASSIGNED: ['COLLECTED'],
  COLLECTED: ['DELIVERED'],
  DELIVERED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export const TRANSITION_ROLES: Partial<Record<`${DonationStatus}->${DonationStatus}`, UserRole[]>> = {
  'AVAILABLE->CLAIMED': ['ngo'],
  'AVAILABLE->CANCELLED': ['donor'],
  'AVAILABLE->EXPIRED': ['admin'], // system/expiryFn also bypasses user role
  'CLAIMED->ASSIGNED': ['volunteer'],
  'ASSIGNED->COLLECTED': ['volunteer'],
  'COLLECTED->DELIVERED': ['volunteer'],
  'DELIVERED->COMPLETED': ['ngo'],
};

export function canTransition(from: DonationStatus, to: DonationStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertTransition(
  from: DonationStatus,
  to: DonationStatus,
  actorRole?: UserRole
): { ok: true } | { ok: false; statusCode: 403 | 409; reason: string } {
  if (!canTransition(from, to)) {
    return {
      ok: false,
      statusCode: 409,
      reason: `Invalid transition from ${from} to ${to}.`,
    };
  }
  if (actorRole) {
    const key = `${from}->${to}` as keyof typeof TRANSITION_ROLES;
    const allowedRoles = TRANSITION_ROLES[key];
    if (allowedRoles && !allowedRoles.includes(actorRole)) {
      return {
        ok: false,
        statusCode: 403,
        reason: `Role ${actorRole} cannot transition donation from ${from} to ${to}.`,
      };
    }
  }
  return { ok: true };
}
