import type { FoodType } from './types';

export const MAX_PICKUP_WINDOW_HOURS: Record<FoodType, number> = {
  hot_meal: 2,
  packaged: 24,
  bakery: 12,
  raw_produce: 48,
};

export const FOOD_SAFETY_DISCLAIMER =
  'Guidance only — WinterWaste provides deterministic pickup-window guidance, not food-safety certification. Donors and NGOs remain responsible for inspecting temperature, packaging, odour, and allergens before distribution.';

export interface SafetyValidationResult {
  valid: boolean;
  maxHours: number;
  windowMinutes: number;
  error?: string;
}

export function validateSafetyWindow(
  foodType: FoodType,
  preparedAtIso: string,
  pickupDeadlineIso: string,
  now: Date = new Date()
): SafetyValidationResult {
  const maxHours = MAX_PICKUP_WINDOW_HOURS[foodType];
  const preparedMs = Date.parse(preparedAtIso);
  const deadlineMs = Date.parse(pickupDeadlineIso);
  const nowMs = now.getTime();

  if (Number.isNaN(preparedMs)) {
    return { valid: false, maxHours, windowMinutes: 0, error: 'preparedAt must be a valid ISO timestamp.' };
  }
  if (Number.isNaN(deadlineMs)) {
    return { valid: false, maxHours, windowMinutes: 0, error: 'pickupDeadline must be a valid ISO timestamp.' };
  }

  // Allow 5 min clock skew into the future for preparedAt
  if (preparedMs > nowMs + 5 * 60 * 1000) {
    return { valid: false, maxHours, windowMinutes: 0, error: 'preparedAt cannot be in the future.' };
  }
  if (deadlineMs <= preparedMs) {
    return {
      valid: false,
      maxHours,
      windowMinutes: 0,
      error: 'pickupDeadline must be after preparedAt.',
    };
  }
  if (deadlineMs <= nowMs) {
    return {
      valid: false,
      maxHours,
      windowMinutes: Math.round((deadlineMs - preparedMs) / 60000),
      error: 'pickupDeadline must be in the future.',
    };
  }

  const maxMs = maxHours * 60 * 60 * 1000;
  const windowMs = deadlineMs - preparedMs;
  const windowMinutes = Math.round(windowMs / 60000);

  if (windowMs > maxMs) {
    return {
      valid: false,
      maxHours,
      windowMinutes,
      error: `For ${foodType.replace('_', ' ')}, pickupDeadline must be within ${maxHours}h of preparedAt (requested ${(windowMs / 3600000).toFixed(1)}h).`,
    };
  }

  return { valid: true, maxHours, windowMinutes };
}
