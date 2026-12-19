import crypto from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { getDocClient } from '../lib/db';
import { TABLE_NAME } from '../lib/config';
import { HttpError, json, parseJsonBody, requireAuth, requireRole } from '../lib/http';
import { Router } from '../lib/router';
import { findLocalityByArea, findLocalityById } from '../domain/localities';
import { FOOD_SAFETY_DISCLAIMER, validateSafetyWindow } from '../domain/safety';
import { rankNgosForDonation, scoreNgoMatch, type NgoCandidate } from '../domain/matching';
import { createDonationSchema } from '../domain/schemas';
import { storageAdapter } from '../services/storage';
import { toDonationView } from '../services/donations';
import type { ClaimItem, DeliveryItem, DonationMetaItem } from '../domain/types';

interface UserProfileSummary {
  userId: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
}

const router = new Router();

router.post('/api/donations', async ({ event }) => {
  const auth = requireRole(event, ['donor']);
  const input = parseJsonBody(event, createDonationSchema);

  const now = new Date();
  const safety = validateSafetyWindow(input.foodType, input.preparedAt, input.pickupDeadline, now);
  if (!safety.valid) {
    throw new HttpError(400, safety.error || 'Pickup window exceeds food-safety guidance.', 'SAFETY_WINDOW_EXCEEDED');
  }

  const storedImage = storageAdapter.storeImage(input.imageData);
  const ddb = getDocClient();

  const donorRes = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `USER#${auth.sub}`, SK: 'PROFILE' },
    })
  );
  const donor = donorRes.Item as UserProfileSummary | undefined;
  if (!donor) {
    throw new HttpError(404, 'Donor profile not found.', 'USER_NOT_FOUND');
  }

  const locality = input.localityId
    ? findLocalityById(input.localityId)
    : findLocalityByArea(donor.area);
  if (!locality) {
    throw new HttpError(400, 'Please select a valid locality from the Kanpur/Lucknow list.', 'INVALID_LOCALITY');
  }

  const donationId = crypto.randomUUID();
  const nowIso = now.toISOString();
  const preparedIso = new Date(input.preparedAt).toISOString();
  const deadlineIso = new Date(input.pickupDeadline).toISOString();

  const item: DonationMetaItem = {
    PK: `DONATION#${donationId}`,
    SK: 'META',
    GSI1PK: 'MKT#AVAILABLE',
    GSI1SK: deadlineIso,
    GSI2PK: `OWNER#${auth.sub}`,
    GSI2SK: nowIso,
    donationId,
    donorId: auth.sub,
    donorName: donor.name,
    source: input.source,
    description: input.description,
    foodType: input.foodType,
    quantityPackets: input.quantityPackets,
    preparedAt: preparedIso,
    pickupDeadline: deadlineIso,
    storageMethod: input.storageMethod,
    allergens: input.allergens ?? [],
    dietaryTags: input.dietaryTags,
    area: locality.area,
    localityId: locality.id,
    lat: locality.lat,
    lng: locality.lng,
    pickupAddress: input.pickupAddress,
    status: 'AVAILABLE',
    imageData: storedImage,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
      ConditionExpression: 'attribute_not_exists(PK)',
    })
  );

  return json(201, {
    donation: toDonationView(item, now),
    disclaimer: FOOD_SAFETY_DISCLAIMER,
  });
});

router.get('/api/donations/marketplace', async ({ event, query }) => {
  const auth = requireRole(event, ['ngo', 'admin']);
  const ddb = getDocClient();
  const now = new Date();
  const nowIso = now.toISOString();

  // If caller is an NGO, load their profile once to attach match score + plain-language "why".
  let callerNgo: NgoCandidate | null = null;
  if (auth.role === 'ngo') {
    const profRes = await ddb.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: `USER#${auth.sub}`, SK: 'PROFILE' },
      })
    );
    if (profRes.Item) {
      callerNgo = {
        userId: String(profRes.Item.userId),
        name: String(profRes.Item.name),
        area: String(profRes.Item.area),
        lat: Number(profRes.Item.lat),
        lng: Number(profRes.Item.lng),
        nightShelter: Boolean(profRes.Item.nightShelter),
        capacityPerDay: Number(profRes.Item.capacityPerDay ?? 100),
        dietPrefs: (profRes.Item.dietPrefs ?? []) as NgoCandidate['dietPrefs'],
      };
    }
  }

  // GSI1PK = MKT#AVAILABLE, GSI1SK = pickupDeadline (soonest-first), excluding already expired deadlines.
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK > :now',
      ExpressionAttributeValues: {
        ':pk': 'MKT#AVAILABLE',
        ':now': nowIso,
      },
      ScanIndexForward: true,
    })
  );

  const items = ((res.Items ?? []) as DonationMetaItem[])
    .filter((item) => item.status === 'AVAILABLE')
    .map((item) => {
      const view = toDonationView(item, now);
      if (!callerNgo) return view;
      const match = scoreNgoMatch(
        {
          lat: item.lat,
          lng: item.lng,
          foodType: item.foodType,
          quantityPackets: item.quantityPackets,
          dietaryTags: item.dietaryTags,
        },
        callerNgo
      );
      return {
        ...view,
        match: {
          score: match.score,
          distanceKm: match.distanceKm,
          why: match.why,
          nightShelterBoost: match.breakdown.nightShelter > 0,
        },
      };
    })
    .filter((view) => view.effectiveStatus === 'AVAILABLE');

  const foodTypeFilter = query.foodType?.trim();
  const dietaryFilter = query.dietaryTag?.trim();
  const areaFilter = query.area?.trim().toLowerCase();
  const urgencyFilter = query.urgency?.trim().toUpperCase();
  const sourceFilter = query.source?.trim();

  const filtered = items.filter((d) => {
    if (foodTypeFilter && d.foodType !== foodTypeFilter) return false;
    if (dietaryFilter && !d.dietaryTags.includes(dietaryFilter as DonationMetaItem['dietaryTags'][number])) return false;
    if (areaFilter && !d.area.toLowerCase().includes(areaFilter) && d.localityId !== areaFilter) return false;
    if (urgencyFilter && d.urgency.level !== urgencyFilter) return false;
    if (sourceFilter && d.source !== sourceFilter) return false;
    return true;
  });

  return json(200, {
    donations: filtered,
    disclaimer: FOOD_SAFETY_DISCLAIMER,
  });
});

router.get('/api/donations/mine', async ({ event }) => {
  const auth = requireRole(event, ['donor']);
  const ddb = getDocClient();
  const now = new Date();

  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: 'GSI2',
      KeyConditionExpression: 'GSI2PK = :pk',
      ExpressionAttributeValues: {
        ':pk': `OWNER#${auth.sub}`,
      },
      ScanIndexForward: false,
    })
  );

  const donations = ((res.Items ?? []) as DonationMetaItem[])
    .filter((item) => item.SK === 'META')
    .map((item) => toDonationView(item, now));

  return json(200, { donations });
});

router.get('/api/donations/:id', async ({ event, params }) => {
  const auth = requireAuth(event);
  const donationId = params.id;
  if (!donationId) {
    throw new HttpError(400, 'Donation ID is required.', 'INVALID_ID');
  }

  const ddb = getDocClient();
  const now = new Date();

  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: {
        ':pk': `DONATION#${donationId}`,
      },
    })
  );

  const items = res.Items ?? [];
  const meta = items.find((i) => i.SK === 'META') as DonationMetaItem | undefined;
  if (!meta) {
    throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
  }
  const canRead =
    auth.role === 'admin' ||
    meta.donorId === auth.sub ||
    meta.claimedByNgoId === auth.sub ||
    meta.volunteerId === auth.sub ||
    (auth.role === 'ngo' && meta.status === 'AVAILABLE') ||
    (auth.role === 'volunteer' && meta.status === 'CLAIMED');
  if (!canRead) {
    throw new HttpError(403, 'You are not authorized to view this donation.', 'FORBIDDEN');
  }

  const claim = (items.find((i) => i.SK === 'CLAIM') as ClaimItem | undefined) ?? null;
  const delivery = (items.find((i) => i.SK === 'DELIVERY') as DeliveryItem | undefined) ?? null;

  return json(200, {
    donation: toDonationView(meta, now, claim, delivery),
    disclaimer: FOOD_SAFETY_DISCLAIMER,
  });
});

router.get('/api/donations/:id/matches', async ({ event, params }) => {
  const auth = requireRole(event, ['donor', 'admin']);
  const donationId = params.id;
  const ddb = getDocClient();

  const metaRes = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `DONATION#${donationId}`, SK: 'META' },
    })
  );
  const meta = metaRes.Item as DonationMetaItem | undefined;
  if (!meta) {
    throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
  }
  if (auth.role === 'donor' && meta.donorId !== auth.sub) {
    throw new HttpError(403, 'You can only view matches for your own donations.', 'FORBIDDEN');
  }

  const ngoRes = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': 'DIR#NGO' },
    })
  );
  const candidates = (ngoRes.Items ?? []).map((item) => ({
    userId: String(item.userId),
    name: String(item.name),
    area: String(item.area),
    lat: Number(item.lat),
    lng: Number(item.lng),
    nightShelter: Boolean(item.nightShelter),
    capacityPerDay: Number(item.capacityPerDay ?? 100),
    dietPrefs: (item.dietPrefs ?? []) as NgoCandidate['dietPrefs'],
  }));

  const matches = rankNgosForDonation(
    {
      lat: meta.lat,
      lng: meta.lng,
      foodType: meta.foodType,
      quantityPackets: meta.quantityPackets,
      dietaryTags: meta.dietaryTags,
    },
    candidates
  );

  return json(200, { matches });
});

router.post('/api/donations/:id/cancel', async ({ event, params }) => {
  const auth = requireRole(event, ['donor']);
  const donationId = params.id;
  const ddb = getDocClient();
  const nowIso = new Date().toISOString();

  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: `DONATION#${donationId}`, SK: 'META' },
        UpdateExpression: 'SET #status = :cancelled, updatedAt = :now REMOVE GSI1PK, GSI1SK',
        ConditionExpression: '#status = :available AND donorId = :donorId',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':cancelled': 'CANCELLED',
          ':available': 'AVAILABLE',
          ':donorId': auth.sub,
          ':now': nowIso,
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    const updated = res.Attributes as DonationMetaItem;
    return json(200, { donation: toDonationView(updated, new Date(nowIso)) });
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException') {
      const existing = await ddb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: `DONATION#${donationId}`, SK: 'META' },
        })
      );
      if (!existing.Item) {
        throw new HttpError(404, 'Donation not found.', 'NOT_FOUND');
      }
      if (existing.Item.donorId !== auth.sub) {
        throw new HttpError(403, 'You can only cancel your own donations.', 'FORBIDDEN');
      }
      throw new HttpError(
        409,
        `Cannot cancel donation in status ${existing.Item.status}. Only AVAILABLE donations can be cancelled.`,
        'INVALID_TRANSITION'
      );
    }
    throw err;
  }
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
