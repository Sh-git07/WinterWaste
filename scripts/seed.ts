import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { LocalJwtProvider } from '../backend/src/lib/auth';
import { findLocalityById } from '../backend/src/domain/localities';
import type { DietaryTag, DonorSource, FoodType, StorageMethod } from '../backend/src/domain/types';

const IS_REMOTE = process.argv.includes('--remote');
const ENDPOINT = process.env.DYNAMODB_ENDPOINT || 'http://localhost:8000';
const TABLE_NAME = process.env.TABLE_NAME || 'WinterWasteTable';
const REGION = process.env.APP_AWS_REGION || 'ap-south-1';

const ddb = DynamoDBDocumentClient.from(
  new DynamoDBClient(
    IS_REMOTE
      ? { region: REGION }
      : {
          region: REGION,
          endpoint: ENDPOINT,
          credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
        }
  ),
  { marshallOptions: { removeUndefinedValues: true } }
);

const auth = new LocalJwtProvider();
// Default password is for local judging only; set DEMO_PASSWORD for pilot runs.
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'WinterDemo#2026';

interface SeedUser {
  userId: string;
  role: 'admin' | 'donor' | 'ngo' | 'volunteer';
  name: string;
  email: string;
  localityId: string;
  nightShelter?: boolean;
  capacityPerDay?: number;
  dietPrefs?: DietaryTag[];
}

const SEED_USERS: SeedUser[] = [
  {
    userId: 'seed-admin-1',
    role: 'admin',
    name: 'WinterWaste Impact Viewer',
    email: 'admin@winterwaste.local',
    localityId: 'knp-civil-lines',
  },
  {
    userId: 'seed-donor-1',
    role: 'donor',
    name: 'Royal Heritage Banquet',
    email: 'donor.royal@winterwaste.local',
    localityId: 'knp-civil-lines',
  },
  {
    userId: 'seed-donor-2',
    role: 'donor',
    name: 'Gomti Grand Hotel',
    email: 'donor.gomti@winterwaste.local',
    localityId: 'lko-gomti-nagar',
  },
  {
    userId: 'seed-ngo-1',
    role: 'ngo',
    name: 'Aashray Rain Basera (Night Shelter)',
    email: 'ngo.aashray@winterwaste.local',
    localityId: 'knp-naveen-market',
    nightShelter: true,
    capacityPerDay: 220,
    dietPrefs: ['veg', 'jain'],
  },
  {
    userId: 'seed-ngo-2',
    role: 'ngo',
    name: 'Kanpur Seva Rasoi',
    email: 'ngo.seva@winterwaste.local',
    localityId: 'knp-swaroop-nagar',
    nightShelter: false,
    capacityPerDay: 150,
    dietPrefs: ['veg', 'vegan'],
  },
  {
    userId: 'seed-ngo-3',
    role: 'ngo',
    name: 'Hazratganj Warmth Trust',
    email: 'ngo.hazratganj@winterwaste.local',
    localityId: 'lko-hazratganj',
    nightShelter: false,
    capacityPerDay: 180,
    dietPrefs: ['veg', 'non_veg', 'eggetarian'],
  },
  {
    userId: 'seed-vol-1',
    role: 'volunteer',
    name: 'Aarav Verma',
    email: 'vol.aarav@winterwaste.local',
    localityId: 'knp-kakadeo',
  },
  {
    userId: 'seed-vol-2',
    role: 'volunteer',
    name: 'Meera Shukla',
    email: 'vol.meera@winterwaste.local',
    localityId: 'knp-kidwai-nagar',
  },
  {
    userId: 'seed-vol-3',
    role: 'volunteer',
    name: 'Kabir Khan',
    email: 'vol.kabir@winterwaste.local',
    localityId: 'lko-aliganj',
  },
];

async function upsertSeedUsers(nowIso: string) {
  for (const u of SEED_USERS) {
    const loc = findLocalityById(u.localityId)!;
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `USER#${u.userId}`,
          SK: 'PROFILE',
          userId: u.userId,
          role: u.role,
          name: u.name,
          email: u.email,
          passwordHash: auth.hashPassword(DEMO_PASSWORD),
          lat: loc.lat,
          lng: loc.lng,
          area: loc.area,
          nightShelter: Boolean(u.nightShelter),
          capacityPerDay: u.role === 'ngo' ? u.capacityPerDay ?? 120 : undefined,
          dietPrefs: u.role === 'ngo' ? u.dietPrefs ?? ['veg'] : [],
          createdAt: nowIso,
        },
      })
    );

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `EMAIL#${u.email}`,
          SK: 'LOOKUP',
          userId: u.userId,
          role: u.role,
          createdAt: nowIso,
        },
      })
    );

    if (u.role === 'ngo') {
      await ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: {
            PK: 'DIR#NGO',
            SK: `USER#${u.userId}`,
            userId: u.userId,
            name: u.name,
            area: loc.area,
            lat: loc.lat,
            lng: loc.lng,
            nightShelter: Boolean(u.nightShelter),
            capacityPerDay: u.capacityPerDay ?? 120,
            dietPrefs: u.dietPrefs ?? ['veg'],
          },
        })
      );
    }
  }
}

interface SeedDonationSpec {
  id: string;
  donorId: string;
  donorName: string;
  localityId: string;
  pickupAddress: string;
  source: DonorSource;
  foodType: FoodType;
  description: string;
  quantityPackets: number;
  preparedOffsetMin: number;
  deadlineOffsetMin: number;
  storageMethod: StorageMethod;
  dietaryTags: DietaryTag[];
  allergens: string[];
  status: 'AVAILABLE' | 'CLAIMED' | 'ASSIGNED' | 'COLLECTED' | 'DELIVERED' | 'COMPLETED';
  ngoId?: string;
  ngoName?: string;
  ngoArea?: string;
  ngoNightShelter?: boolean;
  volId?: string;
  volName?: string;
  isDemoSeed?: boolean;
}

const SEED_DONATIONS: SeedDonationSpec[] = [
  {
    id: 'seed-don-1',
    donorId: 'seed-donor-1',
    donorName: 'Royal Heritage Banquet',
    localityId: 'knp-civil-lines',
    pickupAddress: 'Banquet Service Gate 2',
    source: 'wedding',
    foodType: 'hot_meal',
    description: 'Steaming dal makhani, jeera rice & tandoori roti (reception)',
    quantityPackets: 80,
    preparedOffsetMin: -30,
    deadlineOffsetMin: 75,
    storageMethod: 'hot_box',
    dietaryTags: ['veg'],
    allergens: ['dairy', 'gluten'],
    status: 'AVAILABLE',
  },
  {
    id: 'seed-don-2',
    donorId: 'seed-donor-2',
    donorName: 'Gomti Grand Hotel',
    localityId: 'lko-gomti-nagar',
    pickupAddress: 'Rear Kitchen Loading Bay',
    source: 'hotel_buffet',
    foodType: 'bakery',
    description: 'Plum cakes, dinner rolls & winter soup breadsticks',
    quantityPackets: 45,
    preparedOffsetMin: -120,
    deadlineOffsetMin: 360,
    storageMethod: 'room_temp_sealed',
    dietaryTags: ['eggetarian'],
    allergens: ['gluten', 'egg'],
    status: 'AVAILABLE',
  },
  {
    id: 'seed-don-3',
    donorId: 'seed-donor-1',
    donorName: 'Royal Heritage Banquet',
    localityId: 'knp-civil-lines',
    pickupAddress: 'North Lawn Gate',
    source: 'festive_party',
    foodType: 'hot_meal',
    description: 'Veg pulao, paneer kadhai & warm gulab jamun boxes',
    quantityPackets: 55,
    preparedOffsetMin: -95,
    deadlineOffsetMin: 22,
    storageMethod: 'insulated_container',
    dietaryTags: ['veg'],
    allergens: ['dairy'],
    status: 'AVAILABLE',
  },
  {
    id: 'seed-don-4',
    donorId: 'seed-donor-2',
    donorName: 'Gomti Grand Hotel',
    localityId: 'lko-gomti-nagar',
    pickupAddress: 'Staff Exit, Block B',
    source: 'hotel_buffet',
    foodType: 'packaged',
    description: 'Sealed biscuit packs, tetra milk & winter snack kits',
    quantityPackets: 60,
    preparedOffsetMin: -180,
    deadlineOffsetMin: 900,
    storageMethod: 'room_temp_sealed',
    dietaryTags: ['veg'],
    allergens: ['dairy', 'gluten'],
    status: 'CLAIMED',
    ngoId: 'seed-ngo-3',
    ngoName: 'Hazratganj Warmth Trust',
    ngoArea: 'Hazratganj, Lucknow',
    ngoNightShelter: false,
  },
  {
    id: 'seed-don-5',
    donorId: 'seed-donor-1',
    donorName: 'Royal Heritage Banquet',
    localityId: 'knp-civil-lines',
    pickupAddress: 'Main Porch Pick-up',
    source: 'wedding',
    foodType: 'hot_meal',
    description: 'Mixed veg khichdi & pickle tubs for night shelter',
    quantityPackets: 50,
    preparedOffsetMin: -40,
    deadlineOffsetMin: 60,
    storageMethod: 'hot_box',
    dietaryTags: ['veg', 'jain'],
    allergens: [],
    status: 'ASSIGNED',
    ngoId: 'seed-ngo-1',
    ngoName: 'Aashray Rain Basera (Night Shelter)',
    ngoArea: 'Naveen Market, Kanpur',
    ngoNightShelter: true,
    volId: 'seed-vol-1',
    volName: 'Aarav Verma',
  },
  {
    id: 'seed-don-6',
    donorId: 'seed-donor-2',
    donorName: 'Gomti Grand Hotel',
    localityId: 'lko-hazratganj',
    pickupAddress: 'Catering Van Stand',
    source: 'restaurant',
    foodType: 'raw_produce',
    description: 'Fresh seasonal carrots, spinach, potatoes & onions',
    quantityPackets: 35,
    preparedOffsetMin: -240,
    deadlineOffsetMin: 1800,
    storageMethod: 'cold_storage',
    dietaryTags: ['vegan', 'veg'],
    allergens: [],
    status: 'DELIVERED',
    ngoId: 'seed-ngo-3',
    ngoName: 'Hazratganj Warmth Trust',
    ngoArea: 'Hazratganj, Lucknow',
    ngoNightShelter: false,
    volId: 'seed-vol-3',
    volName: 'Kabir Khan',
  },
  // Historical completed demo seed items (flagged isDemoSeed: true)
  {
    id: 'seed-hist-1',
    donorId: 'seed-donor-1',
    donorName: 'Royal Heritage Banquet',
    localityId: 'knp-civil-lines',
    pickupAddress: 'Banquet Service Gate 2',
    source: 'wedding',
    foodType: 'hot_meal',
    description: 'Winter wedding sangeet surplus meals (sample history)',
    quantityPackets: 90,
    preparedOffsetMin: -1600,
    deadlineOffsetMin: -1500,
    storageMethod: 'hot_box',
    dietaryTags: ['veg'],
    allergens: ['dairy'],
    status: 'COMPLETED',
    ngoId: 'seed-ngo-1',
    ngoName: 'Aashray Rain Basera (Night Shelter)',
    ngoArea: 'Naveen Market, Kanpur',
    ngoNightShelter: true,
    volId: 'seed-vol-1',
    volName: 'Aarav Verma',
    isDemoSeed: true,
  },
  {
    id: 'seed-hist-2',
    donorId: 'seed-donor-2',
    donorName: 'Gomti Grand Hotel',
    localityId: 'lko-gomti-nagar',
    pickupAddress: 'Rear Kitchen Loading Bay',
    source: 'festive_party',
    foodType: 'packaged',
    description: 'Christmas Eve snack boxes & juice packs (sample history)',
    quantityPackets: 70,
    preparedOffsetMin: -2800,
    deadlineOffsetMin: -2000,
    storageMethod: 'room_temp_sealed',
    dietaryTags: ['veg'],
    allergens: ['gluten'],
    status: 'COMPLETED',
    ngoId: 'seed-ngo-3',
    ngoName: 'Hazratganj Warmth Trust',
    ngoArea: 'Hazratganj, Lucknow',
    ngoNightShelter: false,
    volId: 'seed-vol-3',
    volName: 'Kabir Khan',
    isDemoSeed: true,
  },
];

async function upsertSeedDonations(now: Date) {
  const nowIso = now.toISOString();

  for (const s of SEED_DONATIONS) {
    const loc = findLocalityById(s.localityId)!;
    const preparedAt = new Date(now.getTime() + s.preparedOffsetMin * 60_000).toISOString();
    const pickupDeadline = new Date(now.getTime() + s.deadlineOffsetMin * 60_000).toISOString();

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `DONATION#${s.id}`,
          SK: 'META',
          ...(s.status === 'AVAILABLE'
            ? { GSI1PK: 'MKT#AVAILABLE', GSI1SK: pickupDeadline }
            : s.status === 'CLAIMED'
              ? { GSI1PK: 'MKT#CLAIMED', GSI1SK: pickupDeadline }
              : {}),
          GSI2PK: `OWNER#${s.donorId}`,
          GSI2SK: preparedAt,
          donationId: s.id,
          donorId: s.donorId,
          donorName: s.donorName,
          source: s.source,
          description: s.description,
          foodType: s.foodType,
          quantityPackets: s.quantityPackets,
          preparedAt,
          pickupDeadline,
          storageMethod: s.storageMethod,
          allergens: s.allergens,
          dietaryTags: s.dietaryTags,
          area: loc.area,
          localityId: loc.id,
          lat: loc.lat,
          lng: loc.lng,
          pickupAddress: s.pickupAddress,
          status: s.status,
          claimedByNgoId: s.ngoId,
          claimedByNgoName: s.ngoName,
          volunteerId: s.volId,
          volunteerName: s.volName,
          isDemoSeed: Boolean(s.isDemoSeed),
          createdAt: preparedAt,
          updatedAt: nowIso,
        },
      })
    );

    if (s.ngoId) {
      await ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: {
            PK: `DONATION#${s.id}`,
            SK: 'CLAIM',
            GSI2PK: `OWNER#${s.ngoId}`,
            GSI2SK: preparedAt,
            donationId: s.id,
            ngoId: s.ngoId,
            ngoName: s.ngoName,
            ngoArea: s.ngoArea,
            ngoNightShelter: Boolean(s.ngoNightShelter),
            claimedAt: preparedAt,
            ...(s.status === 'COMPLETED' ? { confirmedAt: nowIso } : {}),
          },
        })
      );
    }

    if (s.volId) {
      await ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: {
            PK: `DONATION#${s.id}`,
            SK: 'DELIVERY',
            GSI2PK: `OWNER#${s.volId}`,
            GSI2SK: preparedAt,
            donationId: s.id,
            volunteerId: s.volId,
            volunteerName: s.volName,
            assignedAt: preparedAt,
            ...(s.status === 'COLLECTED' || s.status === 'DELIVERED' || s.status === 'COMPLETED'
              ? { collectedAt: preparedAt }
              : {}),
            ...(s.status === 'DELIVERED' || s.status === 'COMPLETED' ? { deliveredAt: nowIso } : {}),
          },
        })
      );
    }
  }
}

async function seedStatsOnce(nowIso: string) {
  const existing = await ddb.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'SEED#MARKER', SK: 'STATS' } })
  );
  if (existing.Item) {
    console.log('Seed stats marker already present; skipping counter bump to stay idempotent.');
    return;
  }

  const demoCompleted = SEED_DONATIONS.filter((d) => d.isDemoSeed && d.status === 'COMPLETED');
  const demoPackets = demoCompleted.reduce((acc, d) => acc + d.quantityPackets, 0);

  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: 'STATS#GLOBAL', SK: 'COUNTERS' },
      UpdateExpression:
        'ADD packetsRescued :packets, donationsCompleted :done, deliveriesCompleted :done, activeDonors :donors, activeNgos :ngos, activeVolunteers :vols SET hasDemoSeed = :true, updatedAt = :now',
      ExpressionAttributeValues: {
        ':packets': demoPackets,
        ':done': demoCompleted.length,
        ':donors': 2,
        ':ngos': 2,
        ':vols': 2,
        ':true': true,
        ':now': nowIso,
      },
    })
  );

  for (const [role, id] of [
    ['donor', 'seed-donor-1'],
    ['donor', 'seed-donor-2'],
    ['ngo', 'seed-ngo-1'],
    ['ngo', 'seed-ngo-3'],
    ['volunteer', 'seed-vol-1'],
    ['volunteer', 'seed-vol-3'],
  ]) {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: { PK: `ACTIVE#${role}`, SK: id, userId: id, role, firstCompletedAt: nowIso },
      })
    );
  }

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: { PK: 'SEED#MARKER', SK: 'STATS', seededAt: nowIso },
    })
  );
}

function printAccountsToTerminal() {
  console.log('\nSeeded accounts (remote/custom mode — docs/demo-accounts.md NOT modified):');
  for (const u of SEED_USERS) {
    const loc = findLocalityById(u.localityId)!;
    console.log(`  - [${u.role}] ${u.name} <${u.email}> (${loc.area})`);
  }
  console.log('  Password: value of DEMO_PASSWORD env var (not written to disk).\n');
}

function writeDemoAccountsDoc() {
  const isCustomPassword = Boolean(process.env.DEMO_PASSWORD && process.env.DEMO_PASSWORD !== 'WinterDemo#2026');
  const passwordLine = isCustomPassword
    ? 'Shared password for all demo accounts: *(set via `DEMO_PASSWORD` environment variable)*'
    : `Shared password for all demo accounts: \`${DEMO_PASSWORD}\``;

  const lines = [
    '# Local Demo Accounts (Seeded)',
    '',
    '> **LOCAL ONLY** — These accounts are seeded into your local `winterwaste-dynamodb` container by `scripts/seed.ts`. Do not reuse these passwords on any public deployment.',
    '',
    passwordLine,
    '',
    '| Role | Name | Email | Locality | Notes |',
    '|---|---|---|---|---|',
    ...SEED_USERS.map((u) => {
      const loc = findLocalityById(u.localityId)!;
      const notes =
        u.role === 'admin'
          ? 'Read-only impact viewer'
          : u.role === 'ngo'
            ? u.nightShelter
              ? `Night Shelter (+10 pt hot-meal boost), cap ${u.capacityPerDay}/day`
              : `NGO, cap ${u.capacityPerDay}/day`
            : '—';
      return `| \`${u.role}\` | ${u.name} | \`${u.email}\` | ${loc.area} | ${notes} |`;
    }),
    '',
    'Run `npm run seed` again after restarting the in-memory DynamoDB Local container.',
    '',
  ];
  const outPath = path.join(process.cwd(), 'docs', 'demo-accounts.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`Wrote ${outPath}`);
}

async function main() {
  if (IS_REMOTE) {
    const envPass = process.env.DEMO_PASSWORD;
    if (!envPass || envPass === 'WinterDemo#2026' || envPass.length < 8) {
      console.error('Refusing remote seed: set a non-default DEMO_PASSWORD (min 8 chars) in your environment.');
      process.exit(1);
    }
    const rl = readline.createInterface({ input, output });
    try {
      const answer = await rl.question(
        `REMOTE SEED WARNING: This will write demo users & donations to AWS DynamoDB table "${TABLE_NAME}" in ${REGION}.\nType "SEED REMOTE" to confirm: `
      );
      if (answer.trim() !== 'SEED REMOTE') {
        console.log('Aborted remote seed.');
        process.exit(1);
      }
    } finally {
      rl.close();
    }
  }

  const now = new Date();
  const nowIso = now.toISOString();
  await upsertSeedUsers(nowIso);
  await upsertSeedDonations(now);
  await seedStatsOnce(nowIso);
  if (IS_REMOTE) {
    printAccountsToTerminal();
  } else {
    writeDemoAccountsDoc();
  }
  console.log(`Seeded ${SEED_USERS.length} users and ${SEED_DONATIONS.length} donations into "${TABLE_NAME}".`);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
