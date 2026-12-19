import { computeUrgency, getEffectiveStatus } from '../domain/urgency';
import type { ClaimItem, DeliveryItem, DonationMetaItem, DonationView } from '../domain/types';

export function toDonationView(
  meta: DonationMetaItem,
  now: Date = new Date(),
  claim?: ClaimItem | null,
  delivery?: DeliveryItem | null,
  options?: { includeImage?: boolean; imageData?: string }
): DonationView {
  const effectiveStatus = getEffectiveStatus(meta.status, meta.pickupDeadline, now);
  const urgency = computeUrgency(meta.preparedAt, meta.pickupDeadline, meta.status, now);
  const hasImage = Boolean(meta.hasImage || meta.imageData || options?.imageData);

  // Never leak imageData on list views; only include when explicitly requested for detail view.
  const { imageData: legacyInlineImage, ...rest } = meta;
  const resolvedImage = options?.includeImage ? (options.imageData ?? legacyInlineImage) : undefined;

  return {
    ...rest,
    hasImage,
    ...(resolvedImage ? { imageData: resolvedImage } : {}),
    effectiveStatus,
    urgency,
    ...(claim !== undefined ? { claim } : {}),
    ...(delivery !== undefined ? { delivery } : {}),
  };
}
