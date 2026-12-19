import { HttpError } from '../lib/http';
import type { ClaimItem, DonationMetaItem } from '../domain/types';

export interface ClaimExecutionResult {
  donation: DonationMetaItem;
  claim: ClaimItem;
}

export interface ClaimStoreAdapter {
  transactClaim(args: {
    donationId: string;
    ngoId: string;
    ngoName: string;
    ngoArea: string;
    ngoNightShelter: boolean;
    nowIso: string;
  }): Promise<void>;
  getDonation(donationId: string): Promise<DonationMetaItem | null>;
}

export async function executeAtomicClaim(
  store: ClaimStoreAdapter,
  args: {
    donationId: string;
    ngoId: string;
    ngoName: string;
    ngoArea: string;
    ngoNightShelter: boolean;
    nowIso?: string;
  }
): Promise<ClaimExecutionResult> {
  const nowIso = args.nowIso ?? new Date().toISOString();

  try {
    await store.transactClaim({
      donationId: args.donationId,
      ngoId: args.ngoId,
      ngoName: args.ngoName,
      ngoArea: args.ngoArea,
      ngoNightShelter: args.ngoNightShelter,
      nowIso,
    });
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TransactionCanceledException') {
      const existing = await store.getDonation(args.donationId);
      if (!existing) {
        throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
      }
      if (existing.status === 'AVAILABLE' && Date.parse(existing.pickupDeadline) <= Date.parse(nowIso)) {
        throw new HttpError(409, 'This donation has passed its safe pickup deadline.', 'EXPIRED');
      }
      throw new HttpError(
        409,
        `Donation is no longer available (current status: ${existing.status}).`,
        'ALREADY_CLAIMED'
      );
    }
    throw err;
  }

  const donation = await store.getDonation(args.donationId);
  if (!donation) {
    throw new HttpError(404, 'Donation not found after claim.', 'NOT_FOUND');
  }

  const claim: ClaimItem = {
    PK: `DONATION#${args.donationId}`,
    SK: 'CLAIM',
    GSI2PK: `OWNER#${args.ngoId}`,
    GSI2SK: nowIso,
    donationId: args.donationId,
    ngoId: args.ngoId,
    ngoName: args.ngoName,
    ngoArea: args.ngoArea,
    ngoNightShelter: args.ngoNightShelter,
    claimedAt: nowIso,
  };

  return { donation, claim };
}
