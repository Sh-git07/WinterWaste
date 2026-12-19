import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { registerUser, req } from './helpers';

const ENDPOINT = process.env.DYNAMODB_ENDPOINT || 'http://localhost:8000';
const TABLE_NAME = process.env.TABLE_NAME || 'WinterWasteTable';
const REGION = process.env.APP_AWS_REGION || 'ap-south-1';

const ddb = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    region: REGION,
    endpoint: ENDPOINT,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  }),
  { marshallOptions: { removeUndefinedValues: true } }
);

function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log(`PASS  ${msg}`);
  } else {
    console.error(`FAIL  ${msg}`);
    process.exit(1);
  }
}

async function main() {
  const runId = Date.now();
  const count = 60;
  // ~150 KB JPEG data URL (binary 150 KB -> 200,000 base64 chars)
  const bigImageData = 'data:image/jpeg;base64,' + 'A'.repeat(200_000);

  const donor = await registerUser({
    name: `Page Donor ${runId}`,
    email: `qa-pagedonor-${runId}@winterwaste.local`,
    role: 'donor',
  });
  const ngo = await registerUser({
    name: `Page NGO ${runId}`,
    email: `qa-pagengo-${runId}@winterwaste.local`,
    role: 'ngo',
  });
  assert(donor.status === 201 && ngo.status === 201, 'Registered donor & NGO for pagination test');

  const now = Date.now();
  const createdIds: string[] = [];

  // Seed 60 AVAILABLE donations with separate 150 KB DONATION#<id>/IMAGE items
  for (let i = 0; i < count; i++) {
    const id = `pg-${runId}-${String(i).padStart(3, '0')}`;
    createdIds.push(id);
    const preparedAt = new Date(now - 10 * 60_000).toISOString();
    // Stagger deadlines distinctly (from +4h to +4h59m) so ordering is deterministic
    const pickupDeadline = new Date(now + (240 + i) * 60_000).toISOString();

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `DONATION#${id}`,
          SK: 'META',
          GSI1PK: 'MKT#AVAILABLE',
          GSI1SK: pickupDeadline,
          GSI2PK: `OWNER#${donor.data.user.userId}`,
          GSI2SK: new Date(now + i * 1000).toISOString(),
          donationId: id,
          donorId: donor.data.user.userId,
          donorName: donor.data.user.name,
          source: 'wedding',
          description: `Pagination test meal #${i}`,
          foodType: 'packaged',
          quantityPackets: 10 + i,
          preparedAt,
          pickupDeadline,
          storageMethod: 'room_temp_sealed',
          allergens: [],
          dietaryTags: ['veg'],
          area: 'Civil Lines, Kanpur',
          localityId: 'knp-civil-lines',
          lat: 26.4754,
          lng: 80.3468,
          pickupAddress: `Gate ${i}`,
          status: 'AVAILABLE',
          hasImage: true,
          createdAt: preparedAt,
          updatedAt: preparedAt,
        },
      })
    );

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `DONATION#${id}`,
          SK: 'IMAGE',
          donationId: id,
          imageData: bigImageData,
          contentType: 'image/jpeg',
          createdAt: preparedAt,
        },
      })
    );
  }
  console.log(`Seeded ${count} donations with 150 KB separate IMAGE items.`);

  try {
    // 1. Test limit > 50 is capped at 50
    const capRes = await req<{ items: { donationId: string; imageData?: string; hasImage?: boolean }[]; nextToken: string | null }>(
      'GET',
      '/api/donations/marketplace?limit=100',
      undefined,
      ngo.data.token
    );
    assert(capRes.status === 200, `limit=100 returns HTTP 200 (got ${capRes.status})`);
    assert(capRes.data.items.length === 50, `limit=100 capped at 50 items (got ${capRes.data.items.length})`);
    assert(Boolean(capRes.data.nextToken), 'nextToken returned when more than 50 items exist');

    // 2. Walk ALL pages with limit=20 and verify all 60 test donations appear, sorted, no dupes, NO imageData
    const seen = new Set<string>();
    const allItems: { donationId: string; pickupDeadline: string; imageData?: string; hasImage?: boolean }[] = [];
    let token: string | null = null;
    let pages = 0;

    do {
      pages += 1;
      const qs: string = token
        ? `/api/donations/marketplace?limit=20&nextToken=${encodeURIComponent(token)}`
        : '/api/donations/marketplace?limit=20';
      const page: {
        status: number;
        data: {
          items: { donationId: string; pickupDeadline: string; imageData?: string; hasImage?: boolean }[];
          nextToken: string | null;
        };
      } = await req('GET', qs, undefined, ngo.data.token);
      assert(page.status === 200, `Page ${pages} returned HTTP 200`);
      for (const item of page.data.items) {
        assert(!('imageData' in item) || item.imageData === undefined, `No imageData in list item ${item.donationId}`);
        assert(!seen.has(item.donationId), `No duplicate item ${item.donationId}`);
        seen.add(item.donationId);
        allItems.push(item);
      }
      token = page.data.nextToken;
    } while (token && pages < 20);

    const seededReturned = allItems.filter((item) => item.donationId.startsWith(`pg-${runId}-`));
    assert(
      seededReturned.length === count,
      `All ${count} seeded donations returned across ${pages} pages (got ${seededReturned.length})`
    );

    const deadlines = allItems.map((i) => Date.parse(i.pickupDeadline));
    const ordered = deadlines.every((v, i) => i === 0 || v >= deadlines[i - 1]);
    assert(ordered, 'All marketplace items ordered soonest pickupDeadline first');

    // 3. Verify tampered nextToken returns 400
    const badScope = Buffer.from(
      JSON.stringify({ PK: 'DONATION#x', SK: 'META', GSI1PK: 'MKT#OTHER', GSI1SK: '2026-01-01' })
    ).toString('base64url');
    const badRes = await req(
      'GET',
      `/api/donations/marketplace?nextToken=${encodeURIComponent(badScope)}`,
      undefined,
      ngo.data.token
    );
    assert(badRes.status === 400, `Tampered nextToken returns 400 (got ${badRes.status})`);

    // 4. Verify GET /api/donations/:id/image returns the 150 KB JPEG
    const sampleId = createdIds[0];
    const imgRes = await req<{ imageData: string; contentType: string }>(
      'GET',
      `/api/donations/${sampleId}/image`,
      undefined,
      ngo.data.token
    );
    assert(
      imgRes.status === 200 && imgRes.data.imageData === bigImageData,
      `GET /api/donations/${sampleId}/image returns full 150 KB image`
    );

    // 5. Verify donor /mine pagination returns all 60 with no imageData
    const mineRes = await req<{ items: { donationId: string; imageData?: string }[]; nextToken: string | null }>(
      'GET',
      '/api/donations/mine?limit=100',
      undefined,
      donor.data.token
    );
    assert(
      mineRes.status === 200 &&
        mineRes.data.items.length === 50 &&
        Boolean(mineRes.data.nextToken) &&
        mineRes.data.items.every((i) => !('imageData' in i)),
      'Donor /mine caps limit at 50, sets nextToken, and omits imageData'
    );

    console.log('\nALL PAGINATION & IMAGE-SEPARATION TESTS PASSED');
  } finally {
    // Clean up the 60 seeded test items + images so local DB stays tidy
    await Promise.all(
      createdIds.flatMap((id) => [
        ddb.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { PK: `DONATION#${id}`, SK: 'META' } })),
        ddb.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { PK: `DONATION#${id}`, SK: 'IMAGE' } })),
      ])
    );
    console.log(`Cleaned up ${createdIds.length} temporary pagination test items.`);
  }
}

main().catch((err) => {
  console.error('Pagination test crashed:', err);
  process.exit(1);
});
