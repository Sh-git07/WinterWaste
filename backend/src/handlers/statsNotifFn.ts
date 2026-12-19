import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { getDocClient } from '../lib/db';
import { json } from '../lib/http';
import { Router } from '../lib/router';
import { LOCALITIES } from '../domain/localities';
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

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
