import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:3000';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';

export interface QaResult {
  area: string;
  name: string;
  passed: boolean;
  severity?: Severity;
  detail: string;
  reproduction?: string;
}

export interface ApiResponse<T = Record<string, unknown>> {
  status: number;
  data: T;
  rawText: string;
  ms: number;
}

export async function req<T = Record<string, unknown>>(
  method: string,
  urlPath: string,
  body?: unknown,
  token?: string,
  rawBody?: string
): Promise<ApiResponse<T>> {
  const start = performance.now();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  const init: RequestInit = {
    method,
    headers,
  };
  if (rawBody !== undefined) {
    init.body = rawBody;
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE_URL}${urlPath}`, init);
  const rawText = await res.text();
  const ms = Math.round(performance.now() - start);
  let data: T;
  try {
    data = rawText ? (JSON.parse(rawText) as T) : ({} as T);
  } catch {
    data = { rawText } as unknown as T;
  }
  return { status: res.status, data, rawText, ms };
}

export function loadLocalJwtSecret(): string {
  const envPath = path.join(process.cwd(), 'env.json');
  const parsed = JSON.parse(fs.readFileSync(envPath, 'utf8')) as {
    Parameters?: { JWT_SECRET?: string };
  };
  const secret = parsed.Parameters?.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET not found in env.json');
  return secret;
}

export function forgeExpiredToken(userId: string, role: string, email: string, name: string): string {
  const secret = loadLocalJwtSecret();
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      role,
      email,
      name,
      iat: now - 3600,
      exp: now - 60,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function tamperTokenRole(validToken: string, newRole: string): string {
  const [header, payload, sig] = validToken.split('.');
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
  decoded.role = newRole;
  const tamperedPayload = Buffer.from(JSON.stringify(decoded)).toString('base64url');
  return `${header}.${tamperedPayload}.${sig}`;
}

export function tamperTokenSignature(validToken: string): string {
  const [header, payload, sig] = validToken.split('.');
  const flipped = sig.slice(0, -1) + (sig.endsWith('A') ? 'B' : 'A');
  return `${header}.${payload}.${flipped}`;
}

export async function registerUser(args: {
  name: string;
  email: string;
  password?: string;
  role: 'donor' | 'ngo' | 'volunteer';
  localityId?: string;
  nightShelter?: boolean;
  capacityPerDay?: number;
  dietPrefs?: string[];
}) {
  return req<{ token: string; user: { userId: string; role: string; email: string; name: string } }>(
    'POST',
    '/api/auth/register',
    {
      name: args.name,
      email: args.email,
      password: args.password ?? 'QaPassword#123',
      role: args.role,
      localityId: args.localityId ?? 'knp-civil-lines',
      ...(args.role === 'ngo'
        ? {
            nightShelter: args.nightShelter ?? false,
            capacityPerDay: args.capacityPerDay ?? 200,
            dietPrefs: args.dietPrefs ?? ['veg'],
          }
        : {}),
    }
  );
}

export function makeDonationPayload(overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    description: 'QA hot dal makhani and rice packets',
    source: 'wedding',
    foodType: 'hot_meal',
    quantityPackets: 20,
    preparedAt: new Date(now - 10 * 60_000).toISOString(),
    pickupDeadline: new Date(now + 90 * 60_000).toISOString(),
    storageMethod: 'hot_box',
    allergens: ['dairy'],
    dietaryTags: ['veg'],
    localityId: 'knp-civil-lines',
    pickupAddress: 'QA Gate 1',
    ...overrides,
  };
}
