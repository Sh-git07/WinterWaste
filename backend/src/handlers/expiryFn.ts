import { getDocClient } from '../lib/db';
import { runExpirySweep } from '../services/expiry';

export async function handler(): Promise<{
  expiredCount: number;
  deadlineAlertsSent: number;
  ranAt: string;
}> {
  const now = new Date();
  const ddb = getDocClient();
  const result = await runExpirySweep(ddb, now);
  return {
    ...result,
    ranAt: now.toISOString(),
  };
}
