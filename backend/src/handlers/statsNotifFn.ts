import crypto from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { getDocClient } from '../lib/db';
import { getPilotInviteCode, TABLE_NAME } from '../lib/config';
import { getBearerToken, HttpError, json, parseJsonBody, rateLimitedResponse, requireAuth, requireRole } from '../lib/http';
import { authProvider } from '../lib/auth';
import { decodeAndValidateNextToken, encodeNextToken, parsePageLimit } from '../lib/pagination';
import { Router } from '../lib/router';
import { LOCALITIES } from '../domain/localities';
import { createFeedbackSchema } from '../domain/schemas';
import { listNotifications, listNotificationsPage, markNotificationRead } from '../services/notifications';
import {
  checkRateLimit,
  createDynamoRateLimitStore,
  extractClientIp,
  USER_WRITE_LIMIT_PER_MIN,
  USER_WRITE_WINDOW_SECONDS,
} from '../services/rateLimit';
import { getGlobalStats } from '../services/stats';

export interface FeedbackItem {
  PK: string;
  SK: 'META';
  GSI1PK: 'FEEDBACK#ALL';
  GSI1SK: string;
  feedbackId: string;
  rating: number;
  comment: string;
  role: string;
  page: string;
  createdAt: string;
}

const router = new Router();

router.get('/api/config', async () => {
  return json(200, {
    inviteRequired: Boolean(getPilotInviteCode()),
  });
});

router.get('/api/localities', async () => {
  return json(200, { localities: LOCALITIES });
});

router.get('/api/stats/impact', async () => {
  const ddb = getDocClient();
  const stats = await getGlobalStats(ddb);
  return json(200, {
    stats,
    includesDemoSeed: stats.hasDemoSeed,
  });
});

router.get('/api/notifications', async ({ event, query }) => {
  const auth = requireAuth(event);
  const ddb = getDocClient();
  const limit = parsePageLimit(query.limit);
  const expectedPk = `NOTIF#${auth.sub}`;
  const exclusiveStartKey = decodeAndValidateNextToken(query.nextToken, { PK: expectedPk });

  const { items, lastEvaluatedKey } = await listNotificationsPage(
    ddb,
    auth.sub,
    limit,
    exclusiveStartKey
  );
  const unreadCount = items.filter((n) => !n.read).length;
  return json(200, {
    items,
    nextToken: encodeNextToken(lastEvaluatedKey),
    unreadCount,
  });
});

router.post('/api/notifications/read-all', async ({ event }) => {
  const auth = requireAuth(event);
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

  const notifications = await listNotifications(ddb, auth.sub);
  const unread = notifications.filter((n) => !n.read);
  await Promise.all(unread.map((n) => markNotificationRead(ddb, auth.sub, n.notifId)));
  return json(200, { markedRead: unread.length });
});

router.post('/api/notifications/:id/read', async ({ event, params }) => {
  const auth = requireAuth(event);
  const ddb = getDocClient();
  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: auth.sub,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

  const ok = await markNotificationRead(ddb, auth.sub, params.id);
  if (!ok) {
    throw new HttpError(404, 'Notification not found.', 'NOT_FOUND');
  }
  return json(200, { ok: true });
});

router.post('/api/feedback', async ({ event }) => {
  const ddb = getDocClient();
  let role = 'visitor';
  let actorId = `ip:${extractClientIp(event)}`;

  const token = getBearerToken(event);
  if (token) {
    try {
      const claims = authProvider.verifyToken(token);
      role = claims.role;
      actorId = claims.sub;
    } catch {
      // Allow feedback even if an expired token was attached; treat as visitor
    }
  }

  const rl = await checkRateLimit(createDynamoRateLimitStore(ddb), {
    scope: 'USER_WRITE',
    identifier: actorId,
    maxRequests: USER_WRITE_LIMIT_PER_MIN,
    windowSeconds: USER_WRITE_WINDOW_SECONDS,
  });
  if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

  const input = parseJsonBody(event, createFeedbackSchema);
  const feedbackId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  const item: FeedbackItem = {
    PK: `FEEDBACK#${feedbackId}`,
    SK: 'META',
    GSI1PK: 'FEEDBACK#ALL',
    GSI1SK: nowIso,
    feedbackId,
    rating: input.rating,
    comment: input.comment,
    role,
    page: input.page,
    createdAt: nowIso,
  };

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
      ConditionExpression: 'attribute_not_exists(PK)',
    })
  );

  return json(201, { feedback: item });
});

router.get('/api/admin/feedback', async ({ event, query }) => {
  requireRole(event, ['admin']);
  const ddb = getDocClient();
  const limit = parsePageLimit(query.limit);
  let exclusiveStartKey = decodeAndValidateNextToken(query.nextToken, {
    GSI1PK: 'FEEDBACK#ALL',
  });

  const ratingFilter = query.rating ? Number(query.rating) : undefined;
  const roleFilter = query.role?.trim();

  const collected: FeedbackItem[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: { ':pk': 'FEEDBACK#ALL' },
        ScanIndexForward: false,
        Limit: Math.max(limit - collected.length, 1),
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const pageItems = (res.Items ?? []) as FeedbackItem[];
    let pageLastEvaluated: Record<string, unknown> | undefined = res.LastEvaluatedKey;

    for (let i = 0; i < pageItems.length; i++) {
      const item = pageItems[i];
      if (ratingFilter && item.rating !== ratingFilter) continue;
      if (roleFilter && item.role !== roleFilter) continue;
      collected.push(item);
      if (collected.length >= limit) {
        if (i < pageItems.length - 1 || res.LastEvaluatedKey) {
          pageLastEvaluated = {
            PK: item.PK,
            SK: item.SK,
            GSI1PK: item.GSI1PK,
            GSI1SK: item.GSI1SK,
          };
        } else {
          pageLastEvaluated = undefined;
        }
        break;
      }
    }

    lastKey = pageLastEvaluated;
    exclusiveStartKey = lastKey as Record<string, string> | undefined;
  } while (collected.length < limit && exclusiveStartKey);

  return json(200, {
    items: collected,
    nextToken: encodeNextToken(lastKey),
  });
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
