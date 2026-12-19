import crypto from 'node:crypto';
import { PutCommand, QueryCommand, UpdateCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { TABLE_NAME } from '../lib/config';

export type NotificationType =
  | 'claimed'
  | 'volunteer_assigned'
  | 'collected'
  | 'delivered'
  | 'completed'
  | 'deadline_approaching';

export interface NotificationItem {
  PK: string;
  SK: string;
  notifId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  donationId: string;
  read: boolean;
  createdAt: string;
}

export async function createNotification(
  ddb: DynamoDBDocumentClient,
  args: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    donationId: string;
    nowIso?: string;
    idempotentSk?: string;
  }
): Promise<boolean> {
  const nowIso = args.nowIso ?? new Date().toISOString();
  const notifId = args.idempotentSk ?? `${nowIso}#${crypto.randomUUID().slice(0, 8)}`;

  const item: NotificationItem = {
    PK: `NOTIF#${args.userId}`,
    SK: notifId,
    notifId,
    userId: args.userId,
    type: args.type,
    title: args.title,
    message: args.message,
    donationId: args.donationId,
    read: false,
    createdAt: nowIso,
  };

  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
        ...(args.idempotentSk ? { ConditionExpression: 'attribute_not_exists(PK)' } : {}),
      })
    );
    return true;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException') {
      return false;
    }
    throw err;
  }
}

export async function listNotifications(
  ddb: DynamoDBDocumentClient,
  userId: string
): Promise<NotificationItem[]> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': `NOTIF#${userId}` },
      ScanIndexForward: false,
      Limit: 50,
    })
  );
  return (res.Items ?? []) as NotificationItem[];
}

export async function markNotificationRead(
  ddb: DynamoDBDocumentClient,
  userId: string,
  notifId: string
): Promise<boolean> {
  try {
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: `NOTIF#${userId}`, SK: notifId },
        UpdateExpression: 'SET #read = :true',
        ConditionExpression: 'attribute_exists(PK)',
        ExpressionAttributeNames: { '#read': 'read' },
        ExpressionAttributeValues: { ':true': true },
      })
    );
    return true;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException') {
      return false;
    }
    throw err;
  }
}
