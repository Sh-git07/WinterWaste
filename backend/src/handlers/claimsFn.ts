import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { GetCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { getDocClient } from '../lib/db';
import { TABLE_NAME } from '../lib/config';
import { HttpError, json, parseJsonBody, rateLimitedResponse, requireRole } from '../lib/http';
import { decodeAndValidateNextToken, encodeNextToken, parsePageLimit } from '../lib/pagination';
import { Router } from '../lib/router';
import { collectDonationSchema } from '../domain/schemas';
import { executeAtomicClaim } from '../services/claimService';
import { toDonationView } from '../services/donations';
import {
  evaluatePickupCodeAttempt,
  generatePickupCode,
  MAX_PICKUP_CODE_ATTEMPTS,
  PICKUP_CODE_LOCK_MS,
  sanitizeDeliveryForRole,
} from '../services/handoffCode';
import { createNotification } from '../services/notifications';
import {
  checkRateLimit,
  createDynamoRateLimitStore,
  USER_WRITE_LIMIT_PER_MIN,
  USER_WRITE_WINDOW_SECONDS,
} from '../services/rateLimit';
import { markActiveActor } from '../services/stats';
import type { ClaimItem, DeliveryItem, DonationMetaItem, DonationView } from '../domain/types';

interface ProfileSummary {
  userId: string;
  name: string;
  area: string;
  nightShelter?: boolean;
}

const router = new Router();

async function getProfile(userId: string): Promise<ProfileSummary> {
  const ddb = getDocClient();
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `USER#${userId}`, SK: 'PROFILE' },
    })
  );
  if (!res.Item) {
    throw new HttpError(404, 'User profile not found.', 'USER_NOT_FOUND');
  }
  return res.Item as ProfileSummary;
}

async function hydrateDonations(
  donationIds: string[],
  now: Date
): Promise<DonationView[]> {
  const ddb = getDocClient();
  const uniqueIds = Array.from(new Set(donationIds));
  const results = await Promise.all(
    uniqueIds.map(async (id) => {
      const res = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `DONATION#${id}` },
        })
      );
      const items = res.Items ?? [];
      const meta = items.find((i) => i.SK === 'META') as DonationMetaItem | undefined;
      if (!meta) return null;
      const claim = (items.find((i) => i.SK === 'CLAIM') as ClaimItem | undefined) ?? null;
      const rawDelivery = (items.find((i) => i.SK === 'DELIVERY') as DeliveryItem | undefined) ?? null;
      // claimsFn routes are exclusively NGO/volunteer; NEVER expose pickupCode here.
      const delivery = sanitizeDeliveryForRole(rawDelivery, 'redacted', '', meta.donorId);
      return toDonationView(meta, now, claim, delivery);
    })
  );
  return results.filter((d): d is DonationView => d !== null);
}

router.post('/api/donations/:id/claim', async ({ event, params }) => {
  const auth = requireRole(event, ['ngo']);
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

  const donationId = params.id;
  const ngo = await getProfile(auth.sub);
  const now = new Date();
  const nowIso = now.toISOString();

  const result = await executeAtomicClaim(
    {
      async transactClaim(args) {
        await ddb.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Put: {
                  TableName: TABLE_NAME,
                  Item: {
                    PK: `DONATION#${args.donationId}`,
                    SK: 'CLAIM',
                    GSI2PK: `OWNER#${args.ngoId}`,
                    GSI2SK: args.nowIso,
                    donationId: args.donationId,
                    ngoId: args.ngoId,
                    ngoName: args.ngoName,
                    ngoArea: args.ngoArea,
                    ngoNightShelter: args.ngoNightShelter,
                    claimedAt: args.nowIso,
                  },
                  ConditionExpression: 'attribute_not_exists(PK)',
                },
              },
              {
                Update: {
                  TableName: TABLE_NAME,
                  Key: { PK: `DONATION#${args.donationId}`, SK: 'META' },
                  UpdateExpression:
                    'SET #status = :claimed, claimedByNgoId = :ngoId, claimedByNgoName = :ngoName, GSI1PK = :mktClaimed, updatedAt = :now',
                  ConditionExpression: '#status = :available AND pickupDeadline > :now',
                  ExpressionAttributeNames: {
                    '#status': 'status',
                  },
                  ExpressionAttributeValues: {
                    ':claimed': 'CLAIMED',
                    ':available': 'AVAILABLE',
                    ':mktClaimed': 'MKT#CLAIMED',
                    ':ngoId': args.ngoId,
                    ':ngoName': args.ngoName,
                    ':now': args.nowIso,
                  },
                },
              },
            ],
          })
        );
      },
      async getDonation(id) {
        const res = await ddb.send(
          new GetCommand({
            TableName: TABLE_NAME,
            Key: { PK: `DONATION#${id}`, SK: 'META' },
          })
        );
        return (res.Item as DonationMetaItem | undefined) ?? null;
      },
    },
    {
      donationId,
      ngoId: auth.sub,
      ngoName: ngo.name,
      ngoArea: ngo.area,
      ngoNightShelter: Boolean(ngo.nightShelter),
      nowIso,
    }
  );

  await createNotification(ddb, {
    userId: result.donation.donorId,
    type: 'claimed',
    titleKey: 'notif.claimed.title',
    messageKey: 'notif.claimed.message',
    params: {
      ngoName: ngo.name,
      description: result.donation.description,
      packets: result.donation.quantityPackets,
    },
    donationId,
    nowIso,
  });

  return json(200, {
    donation: toDonationView(result.donation, now, result.claim, null),
  });
});

router.get('/api/claims/mine', async ({ event, query }) => {
  const auth = requireRole(event, ['ngo']);
  const ddb = getDocClient();
  const now = new Date();
  const limit = parsePageLimit(query.limit);
  const expectedPk = `OWNER#${auth.sub}`;
  let exclusiveStartKey = decodeAndValidateNextToken(query.nextToken, { GSI2PK: expectedPk });

  const claimIds: string[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk',
        ExpressionAttributeValues: { ':pk': expectedPk },
        ScanIndexForward: false,
        Limit: Math.max(limit - claimIds.length, 1),
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const pageItems = (res.Items ?? []) as ClaimItem[];
    let pageLastEvaluated: Record<string, unknown> | undefined = res.LastEvaluatedKey;

    for (let i = 0; i < pageItems.length; i++) {
      const item = pageItems[i];
      if (item.SK !== 'CLAIM') continue;
      claimIds.push(item.donationId);
      if (claimIds.length >= limit) {
        if (i < pageItems.length - 1 || res.LastEvaluatedKey) {
          pageLastEvaluated = {
            PK: item.PK,
            SK: item.SK,
            GSI2PK: item.GSI2PK,
            GSI2SK: item.GSI2SK,
          };
        } else {
          pageLastEvaluated = undefined;
        }
        break;
      }
    }

    lastKey = pageLastEvaluated;
    exclusiveStartKey = lastKey as Record<string, string> | undefined;
  } while (claimIds.length < limit && exclusiveStartKey);

  const items = await hydrateDonations(claimIds, now);
  return json(200, { items, nextToken: encodeNextToken(lastKey) });
});

router.get('/api/tasks/open', async ({ event, query }) => {
  requireRole(event, ['volunteer']);
  const ddb = getDocClient();
  const now = new Date();
  const limit = parsePageLimit(query.limit);
  let exclusiveStartKey = decodeAndValidateNextToken(query.nextToken, { GSI1PK: 'MKT#CLAIMED' });

  const openIds: string[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: { ':pk': 'MKT#CLAIMED' },
        ScanIndexForward: true,
        Limit: Math.max(limit - openIds.length, 1),
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const pageItems = (res.Items ?? []) as DonationMetaItem[];
    let pageLastEvaluated: Record<string, unknown> | undefined = res.LastEvaluatedKey;

    for (let i = 0; i < pageItems.length; i++) {
      const item = pageItems[i];
      if (item.status !== 'CLAIMED') continue;
      openIds.push(item.donationId);
      if (openIds.length >= limit) {
        if (i < pageItems.length - 1 || res.LastEvaluatedKey) {
          pageLastEvaluated = {
            PK: item.PK,
            SK: item.SK,
            GSI1PK: item.GSI1PK ?? 'MKT#CLAIMED',
            GSI1SK: item.GSI1SK ?? item.pickupDeadline,
          };
        } else {
          pageLastEvaluated = undefined;
        }
        break;
      }
    }

    lastKey = pageLastEvaluated;
    exclusiveStartKey = lastKey as Record<string, string> | undefined;
  } while (openIds.length < limit && exclusiveStartKey);

  const items = await hydrateDonations(openIds, now);
  return json(200, { items, nextToken: encodeNextToken(lastKey) });
});

router.get('/api/tasks/mine', async ({ event, query }) => {
  const auth = requireRole(event, ['volunteer']);
  const ddb = getDocClient();
  const now = new Date();
  const limit = parsePageLimit(query.limit);
  const expectedPk = `OWNER#${auth.sub}`;
  let exclusiveStartKey = decodeAndValidateNextToken(query.nextToken, { GSI2PK: expectedPk });

  const deliveryIds: string[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk',
        ExpressionAttributeValues: { ':pk': expectedPk },
        ScanIndexForward: false,
        Limit: Math.max(limit - deliveryIds.length, 1),
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const pageItems = (res.Items ?? []) as DeliveryItem[];
    let pageLastEvaluated: Record<string, unknown> | undefined = res.LastEvaluatedKey;

    for (let i = 0; i < pageItems.length; i++) {
      const item = pageItems[i];
      if (item.SK !== 'DELIVERY') continue;
      deliveryIds.push(item.donationId);
      if (deliveryIds.length >= limit) {
        if (i < pageItems.length - 1 || res.LastEvaluatedKey) {
          pageLastEvaluated = {
            PK: item.PK,
            SK: item.SK,
            GSI2PK: item.GSI2PK,
            GSI2SK: item.GSI2SK,
          };
        } else {
          pageLastEvaluated = undefined;
        }
        break;
      }
    }

    lastKey = pageLastEvaluated;
    exclusiveStartKey = lastKey as Record<string, string> | undefined;
  } while (deliveryIds.length < limit && exclusiveStartKey);

  const items = await hydrateDonations(deliveryIds, now);
  return json(200, { items, nextToken: encodeNextToken(lastKey) });
});

router.post('/api/donations/:id/accept', async ({ event, params }) => {
  const auth = requireRole(event, ['volunteer']);
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

  const donationId = params.id;
  const volunteer = await getProfile(auth.sub);
  const now = new Date();
  const nowIso = now.toISOString();
  const pickupCode = generatePickupCode();

  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: TABLE_NAME,
              Item: {
                PK: `DONATION#${donationId}`,
                SK: 'DELIVERY',
                GSI2PK: `OWNER#${auth.sub}`,
                GSI2SK: nowIso,
                donationId,
                volunteerId: auth.sub,
                volunteerName: volunteer.name,
                assignedAt: nowIso,
                pickupCode,
                pickupCodeConsumed: false,
                pickupCodeAttempts: 0,
              },
              ConditionExpression: 'attribute_not_exists(PK)',
            },
          },
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'META' },
              UpdateExpression:
                'SET #status = :assigned, volunteerId = :volId, volunteerName = :volName, updatedAt = :now REMOVE GSI1PK, GSI1SK',
              ConditionExpression: '#status = :claimed',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':assigned': 'ASSIGNED',
                ':claimed': 'CLAIMED',
                ':volId': auth.sub,
                ':volName': volunteer.name,
                ':now': nowIso,
              },
            },
          },
        ],
      })
    );
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TransactionCanceledException') {
      const existing = await ddb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: `DONATION#${donationId}`, SK: 'META' },
        })
      );
      if (!existing.Item) throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
      throw new HttpError(
        409,
        `Donation cannot be accepted in status ${existing.Item.status}.`,
        'INVALID_TRANSITION'
      );
    }
    throw err;
  }

  const [donation] = await hydrateDonations([donationId], now);
  if (donation) {
    await Promise.all([
      createNotification(ddb, {
        userId: donation.donorId,
        type: 'volunteer_assigned',
        titleKey: 'notif.volunteerAssignedDonor.title',
        messageKey: 'notif.volunteerAssignedDonor.message',
        params: { volunteerName: volunteer.name, description: donation.description },
        donationId,
        nowIso,
      }),
      donation.claimedByNgoId
        ? createNotification(ddb, {
            userId: donation.claimedByNgoId,
            type: 'volunteer_assigned',
            titleKey: 'notif.volunteerAssignedNgo.title',
            messageKey: 'notif.volunteerAssignedNgo.message',
            params: { volunteerName: volunteer.name, description: donation.description },
            donationId,
            nowIso,
          })
        : Promise.resolve(false),
    ]);
  }
  return json(200, { donation });
});

router.post('/api/donations/:id/collect', async ({ event, params }) => {
  const auth = requireRole(event, ['volunteer']);
  const donationId = params.id;
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);
  const now = new Date();
  const nowIso = now.toISOString();

  // Check ownership and state first (also ensures non-assigned volunteers get 403 immediately)
  const [metaRes, deliveryRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `DONATION#${donationId}`, SK: 'META' } })),
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `DONATION#${donationId}`, SK: 'DELIVERY' } })),
  ]);
  const meta = metaRes.Item as DonationMetaItem | undefined;
  if (!meta) throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
  if (meta.volunteerId !== auth.sub) {
    throw new HttpError(403, 'Only the assigned volunteer can mark this collected.', 'FORBIDDEN');
  }
  if (meta.status !== 'ASSIGNED') {
    throw new HttpError(409, `Cannot mark collected from status ${meta.status}.`, 'INVALID_TRANSITION');
  }

  const input = parseJsonBody(event, collectDonationSchema);
  const delivery = deliveryRes.Item as DeliveryItem | undefined;
  if (!delivery) {
    throw new HttpError(404, 'Delivery record not found.', 'NOT_FOUND');
  }

  const verdict = evaluatePickupCodeAttempt({
    expectedCode: delivery.pickupCode,
    consumed: delivery.pickupCodeConsumed,
    submittedCode: input.code,
    currentAttempts: delivery.pickupCodeAttempts ?? 0,
    lockedUntil: delivery.lockedUntil,
    now,
  });

  if (!verdict.ok) {
    // Only update attempt counter/lock when it wasn't already locked
    if (verdict.nextAttempts !== undefined) {
      const { UpdateCommand } = await import('@aws-sdk/lib-dynamodb');
      const lockExpiredOrMissing = !delivery.lockedUntil || Date.parse(delivery.lockedUntil) <= now.getTime();
      const willLock = verdict.nextAttempts >= MAX_PICKUP_CODE_ATTEMPTS;
      const newLockedUntil = willLock ? new Date(now.getTime() + PICKUP_CODE_LOCK_MS).toISOString() : undefined;

      try {
        await ddb.send(
          new UpdateCommand({
            TableName: TABLE_NAME,
            Key: { PK: `DONATION#${donationId}`, SK: 'DELIVERY' },
            UpdateExpression: willLock
              ? 'SET pickupCodeAttempts = :attempts, lockedUntil = :lock'
              : lockExpiredOrMissing && delivery.lockedUntil
                ? 'SET pickupCodeAttempts = :attempts REMOVE lockedUntil'
                : 'SET pickupCodeAttempts = :attempts',
            ConditionExpression:
              'volunteerId = :volId AND (attribute_not_exists(lockedUntil) OR lockedUntil <= :now)',
            ExpressionAttributeValues: {
              ':volId': auth.sub,
              ':attempts': verdict.nextAttempts,
              ':now': nowIso,
              ...(willLock && newLockedUntil ? { ':lock': newLockedUntil } : {}),
            },
          })
        );
      } catch (err: unknown) {
        if (err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException') {
          return json(423, {
            error: 'Too many wrong attempts. Please wait 5 minutes before trying again.',
            code: 'PICKUP_CODE_LOCKED',
            remainingAttempts: 0,
            lockedUntil: delivery.lockedUntil ?? new Date(now.getTime() + PICKUP_CODE_LOCK_MS).toISOString(),
          });
        }
        throw err;
      }
    }

    return json(verdict.statusCode, {
      error:
        verdict.code === 'PICKUP_CODE_LOCKED'
          ? 'Too many wrong attempts. Locked for 5 minutes.'
          : 'Incorrect pickup code.',
      code: verdict.code,
      ...(verdict.remainingAttempts !== undefined ? { remainingAttempts: verdict.remainingAttempts } : {}),
      ...(verdict.lockedUntil ? { lockedUntil: verdict.lockedUntil } : {}),
    });
  }

  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'META' },
              UpdateExpression: 'SET #status = :collected, updatedAt = :now',
              ConditionExpression: '#status = :assigned AND volunteerId = :volId',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':collected': 'COLLECTED',
                ':assigned': 'ASSIGNED',
                ':volId': auth.sub,
                ':now': nowIso,
              },
            },
          },
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'DELIVERY' },
              UpdateExpression:
                'SET collectedAt = :now, pickupCodeConsumed = :true REMOVE pickupCode, lockedUntil',
              ConditionExpression:
                'volunteerId = :volId AND (attribute_not_exists(lockedUntil) OR lockedUntil <= :now)',
              ExpressionAttributeValues: {
                ':volId': auth.sub,
                ':now': nowIso,
                ':true': true,
              },
            },
          },
        ],
      })
    );
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TransactionCanceledException') {
      throw new HttpError(409, 'Could not mark collected due to a concurrent update or active lock.', 'CONFLICT');
    }
    throw err;
  }

  const [donation] = await hydrateDonations([donationId], now);
  if (donation) {
    await Promise.all([
      createNotification(ddb, {
        userId: donation.donorId,
        type: 'collected',
        titleKey: 'notif.collectedDonor.title',
        messageKey: 'notif.collectedDonor.message',
        params: { description: donation.description },
        donationId,
        nowIso,
      }),
      donation.claimedByNgoId
        ? createNotification(ddb, {
            userId: donation.claimedByNgoId,
            type: 'collected',
            titleKey: 'notif.collectedNgo.title',
            messageKey: 'notif.collectedNgo.message',
            params: { description: donation.description },
            donationId,
            nowIso,
          })
        : Promise.resolve(false),
    ]);
  }
  return json(200, { donation });
});

router.post('/api/donations/:id/deliver', async ({ event, params }) => {
  const auth = requireRole(event, ['volunteer']);
  const donationId = params.id;
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);
  const now = new Date();
  const nowIso = now.toISOString();

  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'META' },
              UpdateExpression: 'SET #status = :delivered, updatedAt = :now',
              ConditionExpression: '#status = :collected AND volunteerId = :volId',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':delivered': 'DELIVERED',
                ':collected': 'COLLECTED',
                ':volId': auth.sub,
                ':now': nowIso,
              },
            },
          },
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'DELIVERY' },
              UpdateExpression: 'SET deliveredAt = :now',
              ConditionExpression: 'volunteerId = :volId',
              ExpressionAttributeValues: {
                ':volId': auth.sub,
                ':now': nowIso,
              },
            },
          },
        ],
      })
    );
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TransactionCanceledException') {
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `DONATION#${donationId}`, SK: 'META' } })
      );
      if (!existing.Item) throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
      if (existing.Item.volunteerId !== auth.sub) {
        throw new HttpError(403, 'Only the assigned volunteer can mark this delivered.', 'FORBIDDEN');
      }
      throw new HttpError(409, `Cannot mark delivered from status ${existing.Item.status}.`, 'INVALID_TRANSITION');
    }
    throw err;
  }

  const [donation] = await hydrateDonations([donationId], now);
  if (donation) {
    await Promise.all([
      createNotification(ddb, {
        userId: donation.donorId,
        type: 'delivered',
        titleKey: 'notif.deliveredDonor.title',
        messageKey: 'notif.deliveredDonor.message',
        params: {
          description: donation.description,
          ngoName: donation.claimedByNgoName ?? 'NGO',
        },
        donationId,
        nowIso,
      }),
      donation.claimedByNgoId
        ? createNotification(ddb, {
            userId: donation.claimedByNgoId,
            type: 'delivered',
            titleKey: 'notif.deliveredNgo.title',
            messageKey: 'notif.deliveredNgo.message',
            params: { description: donation.description },
            donationId,
            nowIso,
          })
        : Promise.resolve(false),
    ]);
  }
  return json(200, { donation });
});

router.post('/api/donations/:id/confirm', async ({ event, params }) => {
  const auth = requireRole(event, ['ngo']);
  const donationId = params.id;
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);
  const now = new Date();
  const nowIso = now.toISOString();

  const preRes = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `DONATION#${donationId}`, SK: 'META' },
    })
  );
  const meta = preRes.Item as DonationMetaItem | undefined;
  if (!meta) throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
  if (meta.claimedByNgoId !== auth.sub) {
    throw new HttpError(403, 'Only the claiming NGO can confirm receipt.', 'FORBIDDEN');
  }
  if (meta.status !== 'DELIVERED') {
    throw new HttpError(409, `Cannot confirm donation in status ${meta.status}.`, 'INVALID_TRANSITION');
  }

  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'META' },
              UpdateExpression: 'SET #status = :completed, updatedAt = :now',
              ConditionExpression: '#status = :delivered AND claimedByNgoId = :ngoId',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':completed': 'COMPLETED',
                ':delivered': 'DELIVERED',
                ':ngoId': auth.sub,
                ':now': nowIso,
              },
            },
          },
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: `DONATION#${donationId}`, SK: 'CLAIM' },
              UpdateExpression: 'SET confirmedAt = :now',
              ConditionExpression: 'ngoId = :ngoId',
              ExpressionAttributeValues: {
                ':ngoId': auth.sub,
                ':now': nowIso,
              },
            },
          },
          {
            Update: {
              TableName: TABLE_NAME,
              Key: { PK: 'STATS#GLOBAL', SK: 'COUNTERS' },
              UpdateExpression:
                'ADD packetsRescued :packets, donationsCompleted :one, deliveriesCompleted :one SET updatedAt = :now',
              ExpressionAttributeValues: {
                ':packets': Number(meta.quantityPackets),
                ':one': 1,
                ':now': nowIso,
              },
            },
          },
        ],
      })
    );
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TransactionCanceledException') {
      throw new HttpError(409, 'Donation confirmation conflicted with another update.', 'CONFLICT');
    }
    throw err;
  }

  // Idempotently bump active actor counters without double-counting repeat completions.
  await Promise.all([
    markActiveActor(ddb, 'donor', meta.donorId, nowIso),
    markActiveActor(ddb, 'ngo', auth.sub, nowIso),
    meta.volunteerId ? markActiveActor(ddb, 'volunteer', meta.volunteerId, nowIso) : Promise.resolve(false),
    createNotification(ddb, {
      userId: meta.donorId,
      type: 'completed',
      titleKey: 'notif.completedDonor.title',
      messageKey: 'notif.completedDonor.message',
      params: { packets: meta.quantityPackets, description: meta.description },
      donationId,
      nowIso,
    }),
    meta.volunteerId
      ? createNotification(ddb, {
          userId: meta.volunteerId,
          type: 'completed',
          titleKey: 'notif.completedVol.title',
          messageKey: 'notif.completedVol.message',
          params: { description: meta.description },
          donationId,
          nowIso,
        })
      : Promise.resolve(false),
  ]);

  const [donation] = await hydrateDonations([donationId], now);
  return json(200, { donation });
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
