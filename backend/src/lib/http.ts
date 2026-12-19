import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { z } from 'zod';
import { AuthError, authProvider, type AuthTokenPayload, type UserRole } from './auth';

export class HttpError extends Error {
  statusCode: number;
  code?: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function json(
  statusCode: number,
  body: unknown,
  extraHeaders?: Record<string, string>
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...(extraHeaders ?? {}),
    },
    body: JSON.stringify(body),
  };
}

export function rateLimitedResponse(retryAfterSeconds: number): APIGatewayProxyStructuredResultV2 {
  return json(
    429,
    {
      error: 'Too many requests. Please slow down and try again shortly.',
      code: 'RATE_LIMITED',
      retryAfter: retryAfterSeconds,
    },
    { 'Retry-After': String(retryAfterSeconds) }
  );
}

export function parseJsonBody<T>(event: APIGatewayProxyEventV2, schema: z.ZodType<T>): T {
  let raw: unknown;
  try {
    raw = event.body ? JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body) : {};
  } catch {
    throw new HttpError(400, 'Invalid JSON body', 'INVALID_JSON');
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new HttpError(400, 'Validation failed', 'VALIDATION_ERROR', result.error.flatten());
  }
  return result.data;
}

export function getBearerToken(event: APIGatewayProxyEventV2): string | null {
  const headers = event.headers ?? {};
  const authHeader = headers.authorization ?? headers.Authorization;
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1] : null;
}

export function requireAuth(event: APIGatewayProxyEventV2): AuthTokenPayload {
  const token = getBearerToken(event);
  if (!token) {
    throw new HttpError(401, 'Missing Authorization Bearer token', 'UNAUTHORIZED');
  }
  return authProvider.verifyToken(token);
}

export function requireRole(event: APIGatewayProxyEventV2, allowed: UserRole[]): AuthTokenPayload {
  const user = requireAuth(event);
  if (!allowed.includes(user.role)) {
    throw new HttpError(403, `Forbidden: requires role ${allowed.join(' or ')}`, 'FORBIDDEN');
  }
  return user;
}

export function handleError(err: unknown): APIGatewayProxyStructuredResultV2 {
  if (err instanceof HttpError) {
    return json(err.statusCode, {
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }
  if (err instanceof AuthError) {
    return json(401, { error: err.message, code: 'UNAUTHORIZED' });
  }
  if (err instanceof z.ZodError) {
    return json(400, { error: 'Validation failed', code: 'VALIDATION_ERROR', details: err.flatten() });
  }
  console.error('Unhandled error:', err);
  return json(500, { error: 'Internal server error', code: 'INTERNAL_ERROR' });
}
