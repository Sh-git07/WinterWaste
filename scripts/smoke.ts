const rawBase = process.env.API_BASE || process.env.API_BASE_URL || 'http://127.0.0.1:3000';
const BASE_URL = rawBase.replace(/\/+$/, '');
const INVITE_CODE = process.env.PILOT_INVITE_CODE?.trim();

interface ApiResult<T = Record<string, unknown>> {
  status: number;
  data: T;
}

async function req<T = Record<string, unknown>>(
  method: string,
  path: string,
  body?: unknown,
  token?: string
): Promise<ApiResult<T>> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as T) : ({} as T);
  return { status: res.status, data };
}

function assertStep(name: string, ok: boolean, detail: string) {
  if (ok) {
    console.log(`PASS  ${name} — ${detail}`);
  } else {
    console.error(`FAIL  ${name} — ${detail}`);
    process.exit(1);
  }
}

async function main() {
  const runId = Date.now();
  const pass = 'SmokePass123!';

  // Register donor, two NGOs, volunteer
  const donorReg = await req<{ token: string; user: { userId: string } }>('POST', '/api/auth/register', {
    name: `Smoke Donor ${runId}`,
    email: `smoke-donor-${runId}@winterwaste.local`,
    password: pass,
    role: 'donor',
    localityId: 'knp-civil-lines',
    ...(INVITE_CODE ? { inviteCode: INVITE_CODE } : {}),
  });
  assertStep('Register donor', donorReg.status === 201, `status=${donorReg.status}`);

  const ngo1Reg = await req<{ token: string }>('POST', '/api/auth/register', {
    name: `Smoke Night Shelter ${runId}`,
    email: `smoke-ngo1-${runId}@winterwaste.local`,
    password: pass,
    role: 'ngo',
    localityId: 'knp-naveen-market',
    nightShelter: true,
    capacityPerDay: 200,
    dietPrefs: ['veg'],
    ...(INVITE_CODE ? { inviteCode: INVITE_CODE } : {}),
  });
  assertStep('Register NGO #1', ngo1Reg.status === 201, `status=${ngo1Reg.status}`);

  const ngo2Reg = await req<{ token: string }>('POST', '/api/auth/register', {
    name: `Smoke Rival NGO ${runId}`,
    email: `smoke-ngo2-${runId}@winterwaste.local`,
    password: pass,
    role: 'ngo',
    localityId: 'knp-swaroop-nagar',
    nightShelter: false,
    capacityPerDay: 150,
    dietPrefs: ['veg'],
    ...(INVITE_CODE ? { inviteCode: INVITE_CODE } : {}),
  });
  assertStep('Register NGO #2', ngo2Reg.status === 201, `status=${ngo2Reg.status}`);

  const volReg = await req<{ token: string }>('POST', '/api/auth/register', {
    name: `Smoke Volunteer ${runId}`,
    email: `smoke-vol-${runId}@winterwaste.local`,
    password: pass,
    role: 'volunteer',
    localityId: 'knp-kakadeo',
    ...(INVITE_CODE ? { inviteCode: INVITE_CODE } : {}),
  });
  assertStep('Register volunteer', volReg.status === 201, `status=${volReg.status}`);

  const beforeStats = await req<{ stats: { packetsRescued: number; donationsCompleted: number } }>(
    'GET',
    '/api/stats/impact'
  );
  assertStep(
    'Read impact stats (before)',
    beforeStats.status === 200 && Boolean(beforeStats.data.stats),
    `status=${beforeStats.status}, packets=${beforeStats.data.stats?.packetsRescued}`
  );

  // Donor creates hot_meal donation (90 min window <= 2h)
  const now = Date.now();
  const createRes = await req<{ donation: { donationId: string; status: string } }>(
    'POST',
    '/api/donations',
    {
      description: `Smoke hot dal & roti ${runId}`,
      source: 'wedding',
      foodType: 'hot_meal',
      quantityPackets: 25,
      preparedAt: new Date(now - 10 * 60_000).toISOString(),
      pickupDeadline: new Date(now + 90 * 60_000).toISOString(),
      storageMethod: 'hot_box',
      allergens: ['dairy'],
      dietaryTags: ['veg'],
      localityId: 'knp-civil-lines',
      pickupAddress: 'Smoke Gate 1',
    },
    donorReg.data.token
  );
  const donationId = createRes.data.donation?.donationId;
  assertStep('Donor creates donation', createRes.status === 201 && Boolean(donationId), `id=${donationId}`);

  // Reject unsafe 4h window for hot_meal
  const unsafeRes = await req(
    'POST',
    '/api/donations',
    {
      description: 'Unsafe hot meal test',
      source: 'restaurant',
      foodType: 'hot_meal',
      quantityPackets: 10,
      preparedAt: new Date(now - 5 * 60_000).toISOString(),
      pickupDeadline: new Date(now + 4 * 3600_000).toISOString(),
      storageMethod: 'hot_box',
      allergens: [],
      dietaryTags: ['veg'],
      pickupAddress: 'Gate 9',
    },
    donorReg.data.token
  );
  assertStep('Reject >2h hot_meal window', unsafeRes.status === 400, `status=${unsafeRes.status}`);

  // Concurrent NGO claim race: expect exactly one 200 and one 409
  const [claimA, claimB] = await Promise.all([
    req('POST', `/api/donations/${donationId}/claim`, {}, ngo1Reg.data.token),
    req('POST', `/api/donations/${donationId}/claim`, {}, ngo2Reg.data.token),
  ]);
  const statuses = [claimA.status, claimB.status].sort((a, b) => a - b);
  assertStep('Concurrent NGO claim race', statuses[0] === 200 && statuses[1] === 409, `statuses=${statuses.join(',')}`);

  const winnerToken = claimA.status === 200 ? ngo1Reg.data.token : ngo2Reg.data.token;

  // Volunteer accepts
  const acceptRes = await req<{ donation: { status: string; delivery?: { pickupCode?: string } } }>(
    'POST',
    `/api/donations/${donationId}/accept`,
    {},
    volReg.data.token
  );
  assertStep('Volunteer accept', acceptRes.status === 200 && acceptRes.data.donation.status === 'ASSIGNED', `status=${acceptRes.status}`);
  assertStep('Volunteer accept NEVER leaks pickupCode', !acceptRes.data.donation?.delivery?.pickupCode, 'redacted');

  // NGO detail view NEVER leaks pickupCode
  const ngoView = await req<{ donation: { delivery?: { pickupCode?: string } } }>(
    'GET',
    `/api/donations/${donationId}`,
    undefined,
    winnerToken
  );
  assertStep('NGO detail NEVER leaks pickupCode', !ngoView.data.donation?.delivery?.pickupCode, 'redacted');

  // Donor fetches their secret 4-digit pickup code
  const donorView = await req<{ donation: { delivery?: { pickupCode?: string } } }>(
    'GET',
    `/api/donations/${donationId}`,
    undefined,
    donorReg.data.token
  );
  const pickupCode = donorView.data.donation?.delivery?.pickupCode;
  assertStep('Donor receives 4-digit pickupCode', Boolean(pickupCode && /^\d{4}$/.test(pickupCode)), `code=****`);

  // Wrong code rejected with 400
  const wrongCollect = await req(
    'POST',
    `/api/donations/${donationId}/collect`,
    { code: pickupCode === '0000' ? '1111' : '0000' },
    volReg.data.token
  );
  assertStep('Wrong pickupCode rejected -> 400', wrongCollect.status === 400, `status=${wrongCollect.status}`);

  // Volunteer collects with correct code
  const collectRes = await req<{ donation: { status: string } }>(
    'POST',
    `/api/donations/${donationId}/collect`,
    { code: pickupCode },
    volReg.data.token
  );
  assertStep('Volunteer collect (with valid code)', collectRes.status === 200 && collectRes.data.donation.status === 'COLLECTED', `status=${collectRes.status}`);

  // Volunteer delivers
  const deliverRes = await req<{ donation: { status: string } }>(
    'POST',
    `/api/donations/${donationId}/deliver`,
    {},
    volReg.data.token
  );
  assertStep('Volunteer deliver', deliverRes.status === 200 && deliverRes.data.donation.status === 'DELIVERED', `status=${deliverRes.status}`);

  // NGO confirms receipt
  const confirmRes = await req<{ donation: { status: string } }>(
    'POST',
    `/api/donations/${donationId}/confirm`,
    {},
    winnerToken
  );
  assertStep('NGO confirm receipt', confirmRes.status === 200 && confirmRes.data.donation.status === 'COMPLETED', `status=${confirmRes.status}`);

  // Check atomic impact counters incremented
  const afterStats = await req<{ stats: { packetsRescued: number; donationsCompleted: number } }>(
    'GET',
    '/api/stats/impact'
  );
  const deltaPackets = afterStats.data.stats.packetsRescued - beforeStats.data.stats.packetsRescued;
  const deltaDone = afterStats.data.stats.donationsCompleted - beforeStats.data.stats.donationsCompleted;
  assertStep('Impact counters incremented', deltaPackets === 25 && deltaDone === 1, `+${deltaPackets} packets, +${deltaDone} completed`);

  console.log('\nALL SMOKE CHECKS PASSED');
}

main().catch((err) => {
  console.error('Smoke test crashed:', err);
  process.exit(1);
});
