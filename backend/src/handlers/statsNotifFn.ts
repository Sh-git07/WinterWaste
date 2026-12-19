import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { getDocClient } from '../lib/db';
import { HttpError, json, requireAuth } from '../lib/http';
import { decodeAndValidateNextToken, encodeNextToken, parsePageLimit } from '../lib/pagination';
import { Router } from '../lib/router';
import { LOCALITIES } from '../domain/localities';
import { listNotifications, listNotificationsPage, markNotificationRead } from '../services/notifications';
import { getGlobalStats } from '../services/stats';

const router = new Router();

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
  const notifications = await listNotifications(ddb, auth.sub);
  const unread = notifications.filter((n) => !n.read);
  await Promise.all(unread.map((n) => markNotificationRead(ddb, auth.sub, n.notifId)));
  return json(200, { markedRead: unread.length });
});

router.post('/api/notifications/:id/read', async ({ event, params }) => {
  const auth = requireAuth(event);
  const ddb = getDocClient();
  const ok = await markNotificationRead(ddb, auth.sub, params.id);
  if (!ok) {
    throw new HttpError(404, 'Notification not found.', 'NOT_FOUND');
  }
  return json(200, { ok: true });
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
