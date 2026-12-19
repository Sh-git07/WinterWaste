import fs from 'node:fs';
import path from 'node:path';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

const ENDPOINT = process.env.DYNAMODB_ENDPOINT || 'http://localhost:8000';
const TABLE_NAME = process.env.TABLE_NAME || 'WinterWasteTable';
const REGION = process.env.APP_AWS_REGION || 'ap-south-1';

const ddb = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    region: REGION,
    endpoint: ENDPOINT,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  })
);

interface FeedbackRow {
  feedbackId: string;
  rating: number;
  comment: string;
  role: string;
  page: string;
  createdAt: string;
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function fetchAllFeedback(): Promise<FeedbackRow[]> {
  const items: FeedbackRow[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: { ':pk': 'FEEDBACK#ALL' },
        ScanIndexForward: false,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );
    for (const item of res.Items ?? []) {
      items.push({
        feedbackId: String(item.feedbackId),
        rating: Number(item.rating),
        comment: String(item.comment),
        role: String(item.role),
        page: String(item.page),
        createdAt: String(item.createdAt),
      });
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return items;
}

async function main() {
  const outDir = path.join(process.cwd(), 'pilot-export');
  fs.mkdirSync(outDir, { recursive: true });

  const [statsRes, feedback] = await Promise.all([
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'STATS#GLOBAL', SK: 'COUNTERS' } })),
    fetchAllFeedback(),
  ]);

  const stats = statsRes.Item ?? {
    packetsRescued: 0,
    donationsCompleted: 0,
    deliveriesCompleted: 0,
    activeDonors: 0,
    activeNgos: 0,
    activeVolunteers: 0,
    hasDemoSeed: false,
  };

  const exportedAt = new Date().toISOString();
  const jsonPath = path.join(outDir, 'pilot-export.json');
  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ exportedAt, stats, feedbackCount: feedback.length, feedback }, null, 2),
    'utf8'
  );

  const csvHeader = ['feedbackId', 'rating', 'role', 'page', 'createdAt', 'comment'].join(',');
  const csvRows = feedback.map((f) =>
    [
      csvEscape(f.feedbackId),
      csvEscape(f.rating),
      csvEscape(f.role),
      csvEscape(f.page),
      csvEscape(f.createdAt),
      csvEscape(f.comment),
    ].join(',')
  );
  const csvPath = path.join(outDir, 'feedback.csv');
  fs.writeFileSync(csvPath, [csvHeader, ...csvRows].join('\n'), 'utf8');

  console.log(`Exported ${feedback.length} feedback item(s) and impact stats to pilot-export/`);
}

main().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
