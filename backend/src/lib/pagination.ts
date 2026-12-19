import { z } from 'zod';
import { HttpError } from './http';

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 50;

const cursorKeySchema = z.record(z.string().min(1).max(256));

export function parsePageLimit(raw?: string): number {
  if (raw === undefined || raw.trim() === '') return DEFAULT_PAGE_LIMIT;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new HttpError(400, 'Query parameter "limit" must be a positive integer.', 'INVALID_LIMIT');
  }
  return Math.min(parsed, MAX_PAGE_LIMIT);
}

export function encodeNextToken(lastEvaluatedKey?: Record<string, unknown>): string | null {
  if (!lastEvaluatedKey || Object.keys(lastEvaluatedKey).length === 0) return null;
  return Buffer.from(JSON.stringify(lastEvaluatedKey), 'utf8').toString('base64url');
}

export function decodeAndValidateNextToken(
  token: string | undefined,
  expectedFields: Record<string, string>
): Record<string, string> | undefined {
  if (!token || token.trim() === '') return undefined;

  let decodedStr: string;
  try {
    decodedStr = Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    throw new HttpError(400, 'Invalid nextToken encoding.', 'INVALID_NEXT_TOKEN');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(decodedStr);
  } catch {
    throw new HttpError(400, 'Invalid nextToken JSON.', 'INVALID_NEXT_TOKEN');
  }

  const parsed = cursorKeySchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid nextToken structure.', 'INVALID_NEXT_TOKEN');
  }

  const key = parsed.data;
  if (!key.PK || !key.SK) {
    throw new HttpError(400, 'nextToken is missing required key attributes.', 'INVALID_NEXT_TOKEN');
  }

  for (const [field, expectedValue] of Object.entries(expectedFields)) {
    if (key[field] !== expectedValue) {
      throw new HttpError(400, 'nextToken does not belong to this query scope.', 'INVALID_NEXT_TOKEN');
    }
  }

  return key;
}
