import crypto from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { GetCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { getDocClient } from '../lib/db';
import { TABLE_NAME, getPilotInviteCode } from '../lib/config';
import { authProvider, type UserRole } from '../lib/auth';
import { HttpError, json, parseJsonBody, rateLimitedResponse, requireAuth } from '../lib/http';
import { Router } from '../lib/router';
import { findLocalityById } from '../domain/localities';
import { loginSchema, registerSchema } from '../domain/schemas';
import {
  checkRateLimit,
  createDynamoRateLimitStore,
  extractClientIp,
  REGISTER_LIMIT_PER_HOUR,
  REGISTER_WINDOW_SECONDS,
} from '../services/rateLimit';

interface UserProfileItem {
  PK: string;
  SK: string;
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  passwordHash: string;
  lat: number;
  lng: number;
  area: string;
  nightShelter: boolean;
  capacityPerDay?: number;
  dietPrefs: string[];
  createdAt: string;
}

function toPublicUser(profile: UserProfileItem) {
  return {
    userId: profile.userId,
    role: profile.role,
    name: profile.name,
    email: profile.email,
    lat: profile.lat,
    lng: profile.lng,
    area: profile.area,
    nightShelter: Boolean(profile.nightShelter),
    capacityPerDay: profile.capacityPerDay,
    dietPrefs: profile.dietPrefs ?? [],
    createdAt: profile.createdAt,
  };
}

const router = new Router();

router.post('/api/auth/register', async ({ event }) => {
  const input = parseJsonBody(event, registerSchema);
  const requiredInvite = getPilotInviteCode();
  if (requiredInvite && input.inviteCode !== requiredInvite) {
    throw new HttpError(403, 'Valid pilot invite code is required to register.', 'INVALID_INVITE_CODE');
  }

  const ddb = getDocClient();
  const clientIp = extractClientIp(event);
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'REG',
    identifier: clientIp,
    maxRequests: REGISTER_LIMIT_PER_HOUR,
    windowSeconds: REGISTER_WINDOW_SECONDS,
  });
  if (!rl.allowed) {
    return rateLimitedResponse(rl.retryAfterSeconds);
  }

  const locality = findLocalityById(input.localityId);
  if (!locality) {
    throw new HttpError(400, 'Please select a valid locality from the Kanpur/Lucknow list.', 'INVALID_LOCALITY');
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = authProvider.hashPassword(input.password);

  const profileItem: UserProfileItem = {
    PK: `USER#${userId}`,
    SK: 'PROFILE',
    userId,
    role: input.role,
    name: input.name,
    email: input.email,
    passwordHash,
    lat: locality.lat,
    lng: locality.lng,
    area: locality.area,
    nightShelter: input.role === 'ngo' ? Boolean(input.nightShelter) : false,
    capacityPerDay: input.role === 'ngo' ? input.capacityPerDay ?? 100 : undefined,
    dietPrefs: input.role === 'ngo' ? input.dietPrefs ?? [] : [],
    createdAt: now,
  };

  try {
    const transactItems: NonNullable<ConstructorParameters<typeof TransactWriteCommand>[0]['TransactItems']> = [
      {
        Put: {
          TableName: TABLE_NAME,
          Item: {
            PK: `EMAIL#${input.email}`,
            SK: 'LOOKUP',
            userId,
            role: input.role,
            createdAt: now,
          },
          ConditionExpression: 'attribute_not_exists(PK)',
        },
      },
      {
        Put: {
          TableName: TABLE_NAME,
          Item: profileItem,
          ConditionExpression: 'attribute_not_exists(PK)',
        },
      },
    ];

    if (input.role === 'ngo') {
      transactItems.push({
        Put: {
          TableName: TABLE_NAME,
          Item: {
            PK: 'DIR#NGO',
            SK: `USER#${userId}`,
            userId,
            name: profileItem.name,
            area: profileItem.area,
            lat: profileItem.lat,
            lng: profileItem.lng,
            nightShelter: profileItem.nightShelter,
            capacityPerDay: profileItem.capacityPerDay ?? 100,
            dietPrefs: profileItem.dietPrefs,
          },
          ConditionExpression: 'attribute_not_exists(PK)',
        },
      });
    }

    await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TransactionCanceledException') {
      throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
    }
    throw err;
  }

  const token = authProvider.issueToken({
    userId,
    role: input.role,
    email: input.email,
    name: input.name,
  });

  return json(201, {
    token,
    user: toPublicUser(profileItem),
  });
});

router.post('/api/auth/login', async ({ event }) => {
  const input = parseJsonBody(event, loginSchema);
  const ddb = getDocClient();

  const lookupRes = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `EMAIL#${input.email}`, SK: 'LOOKUP' },
    })
  );

  if (!lookupRes.Item?.userId) {
    throw new HttpError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const profileRes = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `USER#${lookupRes.Item.userId}`, SK: 'PROFILE' },
    })
  );

  const profile = profileRes.Item as UserProfileItem | undefined;
  if (!profile || !authProvider.verifyPassword(input.password, profile.passwordHash)) {
    throw new HttpError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = authProvider.issueToken({
    userId: profile.userId,
    role: profile.role,
    email: profile.email,
    name: profile.name,
  });

  return json(200, {
    token,
    user: toPublicUser(profile),
  });
});

router.get('/api/auth/me', async ({ event }) => {
  const claims = requireAuth(event);
  const ddb = getDocClient();

  const profileRes = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `USER#${claims.sub}`, SK: 'PROFILE' },
    })
  );

  const profile = profileRes.Item as UserProfileItem | undefined;
  if (!profile) {
    throw new HttpError(404, 'User profile not found.', 'USER_NOT_FOUND');
  }

  return json(200, { user: toPublicUser(profile) });
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
