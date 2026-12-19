export const TABLE_NAME = process.env.TABLE_NAME || 'WinterWasteTable';
export const DYNAMODB_ENDPOINT = process.env.DYNAMODB_ENDPOINT || '';
export const AWS_REGION = process.env.APP_AWS_REGION || process.env.AWS_REGION || 'ap-south-1';

export function getPilotInviteCode(): string {
  return (process.env.PILOT_INVITE_CODE || '').trim();
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET environment variable must be configured (min 16 chars).');
  }
  return secret;
}
