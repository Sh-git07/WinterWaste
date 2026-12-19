import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { json } from '../lib/http';
import { Router } from '../lib/router';
import { LOCALITIES } from '../domain/localities';

const router = new Router();

router.get('/api/localities', async () => {
  return json(200, { localities: LOCALITIES });
});

router.get('/api/stats/impact', async () => {
  return json(501, { error: 'Impact stats endpoint will be implemented in Phase 2/4.' });
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  return router.handle(event);
}
