import { describe, expect, it } from 'vitest';
import { executeAtomicClaim, type ClaimStoreAdapter } from '../services/claimService';
import type { DonationMetaItem } from '../domain/types';

function createInMemoryStore(initial: DonationMetaItem): ClaimStoreAdapter {
  let meta: DonationMetaItem | null = { ...initial };
  let claimCreated = false;

  return {
    async transactClaim(args) {
      // Simulate atomic DynamoDB TransactWriteItems conditional check
      await Promise.resolve();
      const canClaim =
        meta !== null &&
        meta.status === 'AVAILABLE' &&
        !claimCreated &&
        Date.parse(meta.pickupDeadline) > Date.parse(args.nowIso);

      if (!canClaim) {
        const err = new Error('Transaction canceled due to ConditionalCheckFailed');
        err.name = 'TransactionCanceledException';
        throw err;
      }

      claimCreated = true;
      meta = {
        ...meta!,
        status: 'CLAIMED',
        claimedByNgoId: args.ngoId,
        claimedByNgoName: args.ngoName,
        GSI1PK: 'MKT#CLAIMED',
        updatedAt: args.nowIso,
      };
    },
    async getDonation() {
      return meta ? { ...meta } : null;
    },
  };
}

describe('atomic claim race condition', () => {
  const baseDonation: DonationMetaItem = {
    PK: 'DONATION#race-1',
    SK: 'META',
    GSI1PK: 'MKT#AVAILABLE',
    GSI1SK: '2026-12-19T22:00:00.000Z',
    GSI2PK: 'OWNER#donor-1',
    GSI2SK: '2026-12-19T18:00:00.000Z',
    donationId: 'race-1',
    donorId: 'donor-1',
    donorName: 'Test Donor',
    source: 'wedding',
    description: 'Hot pulao and dal',
    foodType: 'hot_meal',
    quantityPackets: 50,
    preparedAt: '2026-12-19T18:00:00.000Z',
    pickupDeadline: '2026-12-19T20:00:00.000Z',
    storageMethod: 'hot_box',
    allergens: [],
    dietaryTags: ['veg'],
    area: 'Civil Lines, Kanpur',
    localityId: 'knp-civil-lines',
    lat: 26.4754,
    lng: 80.3468,
    pickupAddress: 'Gate 1',
    status: 'AVAILABLE',
    createdAt: '2026-12-19T18:00:00.000Z',
    updatedAt: '2026-12-19T18:00:00.000Z',
  };

  it('yields exactly one winner and one 409 when two NGOs claim concurrently', async () => {
    const store = createInMemoryStore(baseDonation);
    const nowIso = '2026-12-19T18:30:00.000Z';

    const results = await Promise.allSettled([
      executeAtomicClaim(store, {
        donationId: 'race-1',
        ngoId: 'ngo-a',
        ngoName: 'NGO Alpha',
        ngoArea: 'Civil Lines, Kanpur',
        ngoNightShelter: true,
        nowIso,
      }),
      executeAtomicClaim(store, {
        donationId: 'race-1',
        ngoId: 'ngo-b',
        ngoName: 'NGO Beta',
        ngoArea: 'Swaroop Nagar, Kanpur',
        ngoNightShelter: false,
        nowIso,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.statusCode).toBe(409);
  });

  it('rejects claim with 409 when pickupDeadline has already passed', async () => {
    const store = createInMemoryStore(baseDonation);
    await expect(
      executeAtomicClaim(store, {
        donationId: 'race-1',
        ngoId: 'ngo-a',
        ngoName: 'NGO Alpha',
        ngoArea: 'Civil Lines, Kanpur',
        ngoNightShelter: true,
        nowIso: '2026-12-19T20:05:00.000Z',
      })
    ).rejects.toMatchObject({ statusCode: 409, code: 'EXPIRED' });
  });
});
