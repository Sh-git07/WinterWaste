import { QueryCommand, UpdateCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { TABLE_NAME } from '../lib/config';
import { computeUrgency } from '../domain/urgency';
import type { DonationMetaItem } from '../domain/types';
import { createNotification } from './notifications';

export async function runExpirySweep(
  ddb: DynamoDBDocumentClient,
  now: Date = new Date()
): Promise<{ expiredCount: number; deadlineAlertsSent: number }> {
  const nowIso = now.toISOString();

  // 1. Overdue AVAILABLE donations -> EXPIRED
  const overdueRes = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK <= :now',
      ExpressionAttributeValues: {
        ':pk': 'MKT#AVAILABLE',
        ':now': nowIso,
      },
    })
  );

  let expiredCount = 0;
  for (const item of (overdueRes.Items ?? []) as DonationMetaItem[]) {
    if (item.status !== 'AVAILABLE') continue;
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: item.PK, SK: 'META' },
          UpdateExpression: 'SET #status = :expired, updatedAt = :now REMOVE GSI1PK, GSI1SK',
          ConditionExpression: '#status = :available',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':expired': 'EXPIRED',
            ':available': 'AVAILABLE',
            ':now': nowIso,
          },
        })
      );
      expiredCount += 1;
    } catch (err: unknown) {
      if (!(err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException')) {
        throw err;
      }
    }
  }

  // 2. Soon-to-expire AVAILABLE donations in RED urgency -> idempotent donor alert
  const activeRes = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK > :now',
      ExpressionAttributeValues: {
        ':pk': 'MKT#AVAILABLE',
        ':now': nowIso,
      },
    })
  );

  let deadlineAlertsSent = 0;
  for (const item of (activeRes.Items ?? []) as DonationMetaItem[]) {
    const urgency = computeUrgency(item.preparedAt, item.pickupDeadline, item.status, now);
    if (urgency.level === 'RED') {
      const sent = await createNotification(ddb, {
        userId: item.donorId,
        type: 'deadline_approaching',
        titleKey: 'notif.deadline.title',
        messageKey: 'notif.deadline.message',
        params: {
          description: item.description,
          minutes: urgency.minutesRemaining,
        },
        donationId: item.donationId,
        nowIso,
        idempotentSk: `DEADLINE#${item.donationId}`,
      });
      if (sent) deadlineAlertsSent += 1;
    }
  }

  return { expiredCount, deadlineAlertsSent };
}
