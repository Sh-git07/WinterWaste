import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { UpdateCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { TABLE_NAME } from '../lib/config';

export const USER_WRITE_LIMIT_PER_MIN = 30;
export const USER_WRITE_WINDOW_SECONDS = 60;

export const REGISTER_LIMIT_PER_HOUR = 10;
export const REGISTER_WINDOW_SECONDS = 3600;

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

export interface RateLimitCounterStore {
  increment(key: { pk: string; sk: string; ttlEpochSeconds: number }): Promise<number>;
}

export function extractClientIp(event: APIGatewayProxyEventV2): string {
  const headers = event.headers ?? {};
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (typeof v === 'string') normalized[k.toLowerCase()] = v;
  }

  const cfIp = normalized['cf-connecting-ip']?.trim();
  if (cfIp) return cfIp;

  const xff = normalized['x-forwarded-for']?.trim();
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }

  return event.requestContext?.http?.sourceIp?.trim() || 'unknown';
}

export function createDynamoRateLimitStore(ddb: DynamoDBDocumentClient): RateLimitCounterStore {
  return {
    async increment({ pk, sk, ttlEpochSeconds }) {
      const res = await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: pk, SK: sk },
          UpdateExpression: 'ADD #count :one SET #ttl = if_not_exists(#ttl, :ttl)',
          ExpressionAttributeNames: {
            '#count': 'requestCount',
            '#ttl': 'ttl',
          },
          ExpressionAttributeValues: {
            ':one': 1,
            ':ttl': ttlEpochSeconds,
          },
          ReturnValues: 'UPDATED_NEW',
        })
      );
      return Number(res.Attributes?.requestCount ?? 1);
    },
  };
}

export async function checkRateLimit(
  store: RateLimitCounterStore,
  args: {
    scope: string;
    identifier: string;
    maxRequests: number;
    windowSeconds: number;
    nowMs?: number;
  }
): Promise<RateLimitResult> {
  const nowMs = args.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const bucket = Math.floor(nowSec / args.windowSeconds);
  const windowEndSec = (bucket + 1) * args.windowSeconds;
  const retryAfterSeconds = Math.max(1, windowEndSec - nowSec);
  const ttlEpochSeconds = windowEndSec + 60; // small buffer past window end

  const count = await store.increment({
    pk: `RATELIMIT#${args.scope}#${args.identifier}`,
    sk: `BUCKET#${bucket}`,
    ttlEpochSeconds,
  });

  return {
    allowed: count <= args.maxRequests,
    count,
    retryAfterSeconds,
  };
}
