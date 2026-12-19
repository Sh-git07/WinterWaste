import crypto from 'node:crypto';
import { getJwtSecret } from './config';

export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'admin';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

export interface AuthProvider {
  hashPassword(password: string): string;
  verifyPassword(password: string, storedHash: string): boolean;
  issueToken(user: { userId: string; role: UserRole; email: string; name: string }): string;
  verifyToken(token: string): AuthTokenPayload;
}

const TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8 hours

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export class LocalJwtProvider implements AuthProvider {
  hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
  }

  verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const [, salt, hexHash] = parts;
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }

  issueToken(user: { userId: string; role: UserRole; email: string; name: string }): string {
    const secret = getJwtSecret();
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload: AuthTokenPayload = {
      sub: user.userId,
      role: user.role,
      email: user.email,
      name: user.name,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${header}.${encodedPayload}`;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  verifyToken(token: string): AuthTokenPayload {
    const secret = getJwtSecret();
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AuthError('Invalid token format');
    }
    const [headerB64, payloadB64, sigB64] = parts;

    let header: { alg?: string; typ?: string };
    try {
      header = JSON.parse(base64UrlDecode(headerB64));
    } catch {
      throw new AuthError('Invalid token header');
    }
    if (header.alg !== 'HS256') {
      throw new AuthError('Unsupported token algorithm');
    }

    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(signingInput)
      .digest();
    const actualSig = Buffer.from(sigB64, 'base64url');
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      throw new AuthError('Invalid token signature');
    }

    let payload: AuthTokenPayload;
    try {
      payload = JSON.parse(base64UrlDecode(payloadB64));
    } catch {
      throw new AuthError('Invalid token payload');
    }

    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.role || !payload.exp || payload.exp <= now) {
      throw new AuthError('Token expired or incomplete');
    }
    return payload;
  }
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export const authProvider: AuthProvider = new LocalJwtProvider();
