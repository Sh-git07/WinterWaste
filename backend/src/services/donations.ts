import { computeUrgency, getEffectiveStatus } from '../domain/urgency';
import type { ClaimItem, DeliveryItem, DonationMetaItem, DonationView } from '../domain/types';

export function toDonationView(
  meta: DonationMetaItem,
  now: Date = new Date(),
  claim?: ClaimItem | null,
  delivery?: DeliveryItem | null
): DonationView {
  const effectiveStatus = getEffectiveStatus(meta.status, meta.pickupDeadline, now);
  const urgency = computeUrgency(meta.preparedAt, meta.pickupDeadline, meta.status, now);
  return {
    ...meta,
    effectiveStatus,
    urgency,
    ...(claim !== undefined ? { claim } : {}),
    ...(delivery !== undefined ? { delivery } : {}),
  };
}
