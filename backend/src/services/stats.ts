import { GetCommand, PutCommand, UpdateCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { TABLE_NAME } from '../lib/config';

export interface GlobalStats {
  packetsRescued: number;
  donationsCompleted: number;
  deliveriesCompleted: number;
  activeDonors: number;
  activeNgos: number;
  activeVolunteers: number;
  hasDemoSeed: boolean;
  updatedAt?: string;
}

export async function getGlobalStats(ddb: DynamoDBDocumentClient): Promise<GlobalStats> {
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: 'STATS#GLOBAL', SK: 'COUNTERS' },
    })
  );
  const item = res.Item ?? {};
  return {
    packetsRescued: Number(item.packetsRescued ?? 0),
    donationsCompleted: Number(item.donationsCompleted ?? 0),
    deliveriesCompleted: Number(item.deliveriesCompleted ?? 0),
    activeDonors: Number(item.activeDonors ?? 0),
    activeNgos: Number(item.activeNgos ?? 0),
    activeVolunteers: Number(item.activeVolunteers ?? 0),
    hasDemoSeed: Boolean(item.hasDemoSeed),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
  };
}

export async function markActiveActor(
  ddb: DynamoDBDocumentClient,
  role: 'donor' | 'ngo' | 'volunteer',
  userId: string,
  nowIso: string
): Promise<boolean> {
  const counterField =
    role === 'donor' ? 'activeDonors' : role === 'ngo' ? 'activeNgos' : 'activeVolunteers';
  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `ACTIVE#${role}`,
          SK: userId,
          userId,
          role,
          firstCompletedAt: nowIso,
        },
        ConditionExpression: 'attribute_not_exists(PK)',
      })
    );
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: 'STATS#GLOBAL', SK: 'COUNTERS' },
        UpdateExpression: `ADD ${counterField} :one SET updatedAt = :now`,
        ExpressionAttributeValues: {
          ':one': 1,
          ':now': nowIso,
        },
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
