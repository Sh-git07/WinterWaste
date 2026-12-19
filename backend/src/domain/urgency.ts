import type { DonationStatus, UrgencyInfo } from './types';

export function getEffectiveStatus(
  status: DonationStatus,
  pickupDeadlineIso: string,
  now: Date = new Date()
): DonationStatus {
  if (status === 'AVAILABLE') {
    const deadlineMs = Date.parse(pickupDeadlineIso);
    if (!Number.isNaN(deadlineMs) && deadlineMs <= now.getTime()) {
      return 'EXPIRED';
    }
  }
  return status;
}

export function formatCountdown(minutesRemaining: number): string {
  if (minutesRemaining <= 0) return 'Expired';
  const hours = Math.floor(minutesRemaining / 60);
  const mins = minutesRemaining % 60;
  if (hours === 0) return `Pick up within ${mins}m`;
  if (mins === 0) return `Pick up within ${hours}h`;
  return `Pick up within ${hours}h ${mins}m`;
}

export function computeUrgency(
  preparedAtIso: string,
  pickupDeadlineIso: string,
  status: DonationStatus,
  now: Date = new Date()
): UrgencyInfo {
  const effective = getEffectiveStatus(status, pickupDeadlineIso, now);
  if (effective === 'EXPIRED') {
    return { level: 'EXPIRED', minutesRemaining: 0, percentRemaining: 0, label: 'Expired' };
  }

  const preparedMs = Date.parse(preparedAtIso);
  const deadlineMs = Date.parse(pickupDeadlineIso);
  const nowMs = now.getTime();

  const totalMs = Math.max(1, deadlineMs - preparedMs);
  const remainingMs = Math.max(0, deadlineMs - nowMs);
  const minutesRemaining = Math.ceil(remainingMs / 60000);
  const percentRemaining = Math.min(100, Math.max(0, (remainingMs / totalMs) * 100));

  if (remainingMs <= 0) {
    return { level: 'EXPIRED', minutesRemaining: 0, percentRemaining: 0, label: 'Expired' };
  }

  if (percentRemaining <= 20 || remainingMs < 30 * 60 * 1000) {
    return {
      level: 'RED',
      minutesRemaining,
      percentRemaining: Math.round(percentRemaining),
      label: formatCountdown(minutesRemaining),
    };
  }

  if (percentRemaining <= 50) {
    return {
      level: 'YELLOW',
      minutesRemaining,
      percentRemaining: Math.round(percentRemaining),
      label: formatCountdown(minutesRemaining),
    };
  }

  return {
    level: 'GREEN',
    minutesRemaining,
    percentRemaining: Math.round(percentRemaining),
    label: formatCountdown(minutesRemaining),
  };
}
