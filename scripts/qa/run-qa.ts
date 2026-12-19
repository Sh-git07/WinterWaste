import fs from 'node:fs';
import path from 'node:path';
import {
  BASE_URL,
  forgeExpiredToken,
  makeDonationPayload,
  registerUser,
  req,
  tamperTokenRole,
  tamperTokenSignature,
  type QaResult,
  type Severity,
} from './helpers';

const results: QaResult[] = [];
const runId = Date.now();

function record(
  area: string,
  name: string,
  passed: boolean,
  detail: string,
  severity?: Severity,
  reproduction?: string
) {
  results.push({ area, name, passed, detail, severity, reproduction });
  const tag = passed ? 'PASS' : `FAIL[${severity ?? 'Medium'}]`;
  console.log(`${tag.padEnd(14)} ${area} | ${name} — ${detail}`);
}

async function testAuth() {
  const area = 'AUTH';

  // 1. No token
  const noTok = await req('GET', '/api/auth/me');
  record(area, 'No token -> 401', noTok.status === 401, `status=${noTok.status}`, 'Critical', 'GET /api/auth/me without Authorization header');

  // 2. Register legitimate donor for token tests
  const donorEmail = `qa-donor-${runId}@winterwaste.local`;
  const donorReg = await registerUser({ name: 'QA Donor', email: donorEmail, role: 'donor' });
  record(area, 'Valid donor registration -> 201', donorReg.status === 201, `status=${donorReg.status}`, 'Critical');
  const donorToken = donorReg.data.token;
  const donorId = donorReg.data.user?.userId;

  // 3. Expired token
  const expiredTok = forgeExpiredToken(donorId, 'donor', donorEmail, 'QA Donor');
  const expRes = await req('GET', '/api/auth/me', undefined, expiredTok);
  record(area, 'Expired JWT -> 401', expRes.status === 401, `status=${expRes.status}`, 'Critical', 'GET /api/auth/me with expired HS256 JWT');

  // 4. Tampered signature
  const badSigTok = tamperTokenSignature(donorToken);
  const badSigRes = await req('GET', '/api/auth/me', undefined, badSigTok);
  record(area, 'Tampered JWT signature -> 401', badSigRes.status === 401, `status=${badSigRes.status}`, 'Critical', 'Flip last char of JWT signature');

  // 5. Tampered role claim (donor -> admin)
  const badRoleTok = tamperTokenRole(donorToken, 'admin');
  const badRoleRes = await req('GET', '/api/auth/me', undefined, badRoleTok);
  record(area, 'Tampered role claim in JWT -> 401', badRoleRes.status === 401, `status=${badRoleRes.status}`, 'Critical', 'Edit JWT payload role from donor to admin');

  // 6. Register with role admin
  const adminReg = await req('POST', '/api/auth/register', {
    name: 'Evil Admin',
    email: `qa-admin-${runId}@winterwaste.local`,
    password: 'QaPassword#123',
    role: 'admin',
    localityId: 'knp-civil-lines',
  });
  record(area, 'Register with role admin -> 400', adminReg.status === 400, `status=${adminReg.status}`, 'Critical', 'POST /api/auth/register with role="admin"');

  // 7. Login wrong password
  const badLogin = await req('POST', '/api/auth/login', {
    email: donorEmail,
    password: 'WrongPassword!',
  });
  record(area, 'Login wrong password -> 401', badLogin.status === 401, `status=${badLogin.status}`, 'High', 'POST /api/auth/login with wrong password');

  // 8. Duplicate email (sequential)
  const dupSeq = await registerUser({ name: 'Dup Donor', email: donorEmail, role: 'donor' });
  record(area, 'Duplicate email (sequential) -> 409', dupSeq.status === 409, `status=${dupSeq.status}`, 'High', 'Register same email twice sequentially');

  // 9. Duplicate email (5 simultaneous requests)
  const dupRaceEmail = `qa-duprace-${runId}@winterwaste.local`;
  const dupRace = await Promise.all(
    Array.from({ length: 5 }, (_, i) =>
      registerUser({ name: `Race User ${i}`, email: dupRaceEmail, role: 'donor' })
    )
  );
  const dup201 = dupRace.filter((r) => r.status === 201).length;
  const dup409 = dupRace.filter((r) => r.status === 409).length;
  record(
    area,
    '5 simultaneous duplicate emails -> 1x201, 4x409',
    dup201 === 1 && dup409 === 4,
    `statuses=${dupRace.map((r) => r.status).join(',')}`,
    'High',
    '5 concurrent POST /api/auth/register with identical email'
  );

  // 10. Very long name (>80 chars)
  const longNameRes = await registerUser({
    name: 'A'.repeat(200),
    email: `qa-long-${runId}@winterwaste.local`,
    role: 'donor',
  });
  record(area, 'Very long name (200 chars) rejected -> 400', longNameRes.status === 400, `status=${longNameRes.status}`, 'Medium', 'Register with 200-char name');

  // 11. Unicode (Hindi + emoji) name
  const unicodeRes = await registerUser({
    name: 'अन्नपूर्णा रसोई 🍲❄️',
    email: `qa-unicode-${runId}@winterwaste.local`,
    role: 'donor',
  });
  const unicodeOk = unicodeRes.status === 201 && unicodeRes.data.user?.name === 'अन्नपूर्णा रसोई 🍲❄️';
  record(area, 'Unicode Hindi/emoji name preserved', unicodeOk, `status=${unicodeRes.status}, name=${unicodeRes.data.user?.name}`, 'Medium', 'Register with Hindi + emoji name');

  return { donorToken, donorId };
}

async function testAuthorization(donorToken: string, donorId: string) {
  const area = 'AUTHZ';

  const donor2 = await registerUser({ name: 'QA Donor 2', email: `qa-donor2-${runId}@winterwaste.local`, role: 'donor' });
  const ngoA = await registerUser({ name: 'QA NGO A', email: `qa-ngoa-${runId}@winterwaste.local`, role: 'ngo', nightShelter: true });
  const ngoB = await registerUser({ name: 'QA NGO B', email: `qa-ngob-${runId}@winterwaste.local`, role: 'ngo' });
  const volA = await registerUser({ name: 'QA Vol A', email: `qa-vola-${runId}@winterwaste.local`, role: 'volunteer' });
  const volB = await registerUser({ name: 'QA Vol B', email: `qa-volb-${runId}@winterwaste.local`, role: 'volunteer' });

  // Donor creates a donation
  const dRes = await req<{ donation: { donationId: string } }>('POST', '/api/donations', makeDonationPayload(), donorToken);
  const donationId = dRes.data.donation?.donationId;

  // 1. Donor claiming a donation -> 403
  const donorClaim = await req('POST', `/api/donations/${donationId}/claim`, {}, donorToken);
  record(area, 'Donor cannot claim donation -> 403', donorClaim.status === 403, `status=${donorClaim.status}`, 'Critical', 'POST /api/donations/:id/claim with donor JWT');

  // 2. NGO creating a donation -> 403
  const ngoCreate = await req('POST', '/api/donations', makeDonationPayload(), ngoA.data.token);
  record(area, 'NGO cannot create donation -> 403', ngoCreate.status === 403, `status=${ngoCreate.status}`, 'Critical', 'POST /api/donations with NGO JWT');

  // 3. Donor B cancelling Donor A's donation -> 403
  const otherCancel = await req('POST', `/api/donations/${donationId}/cancel`, {}, donor2.data.token);
  record(area, 'Donor B cannot cancel Donor A donation -> 403', otherCancel.status === 403, `status=${otherCancel.status}`, 'Critical', 'POST /api/donations/:id/cancel with another donor JWT');

  // Claim by NGO A, accept by Vol A
  await req('POST', `/api/donations/${donationId}/claim`, {}, ngoA.data.token);
  await req('POST', `/api/donations/${donationId}/accept`, {}, volA.data.token);

  // 4. Vol B cannot collect/deliver Vol A's delivery -> 403
  const volBCollect = await req('POST', `/api/donations/${donationId}/collect`, { code: '1234' }, volB.data.token);
  record(area, 'Volunteer B cannot collect Volunteer A task -> 403', volBCollect.status === 403, `status=${volBCollect.status}`, 'Critical', 'POST /api/donations/:id/collect with non-assigned volunteer JWT');

  const authzDonorView = await req<{ donation: { delivery?: { pickupCode?: string } } }>('GET', `/api/donations/${donationId}`, undefined, donorToken);
  await req('POST', `/api/donations/${donationId}/collect`, { code: authzDonorView.data.donation?.delivery?.pickupCode }, volA.data.token);
  const volBDeliver = await req('POST', `/api/donations/${donationId}/deliver`, {}, volB.data.token);
  record(area, 'Volunteer B cannot deliver Volunteer A task -> 403', volBDeliver.status === 403, `status=${volBDeliver.status}`, 'Critical', 'POST /api/donations/:id/deliver with non-assigned volunteer JWT');

  await req('POST', `/api/donations/${donationId}/deliver`, {}, volA.data.token);

  // 5. NGO B cannot confirm NGO A's claim -> 403
  const ngoBConfirm = await req('POST', `/api/donations/${donationId}/confirm`, {}, ngoB.data.token);
  record(area, 'NGO B cannot confirm NGO A claim -> 403', ngoBConfirm.status === 403, `status=${ngoBConfirm.status}`, 'Critical', 'POST /api/donations/:id/confirm with non-claiming NGO JWT');

  // 6. Reading another user's notifications -> API only exposes caller's own notifications, verify cross-user mark-read fails (404)
  const donorNotifs = await req<{ items: { notifId: string }[] }>('GET', '/api/notifications', undefined, donorToken);
  const firstNotifId = donorNotifs.data.items?.[0]?.notifId;
  if (firstNotifId) {
    const crossRead = await req(
      'POST',
      `/api/notifications/${encodeURIComponent(firstNotifId)}/read`,
      {},
      donor2.data.token
    );
    record(area, 'Donor B cannot mark Donor A notification read -> 404', crossRead.status === 404, `status=${crossRead.status}`, 'High', 'POST /api/notifications/:donorANotifId/read as Donor B');
  } else {
    record(area, 'Donor notification created for cross-read test', false, 'no notification found for donor', 'Medium');
  }

  // 7. Donor B cannot view Donor A's donation matches -> 403
  const crossMatches = await req('GET', `/api/donations/${donationId}/matches`, undefined, donor2.data.token);
  record(area, 'Donor B cannot view Donor A matches -> 403', crossMatches.status === 403, `status=${crossMatches.status}`, 'High', 'GET /api/donations/:id/matches as non-owner donor');

  // 8. Check GET /api/donations/:id access by unrelated donor (potential privacy/IDOR check!)
  const crossGet = await req('GET', `/api/donations/${donationId}`, undefined, donor2.data.token);
  record(
    area,
    'Unrelated donor reading full donation detail (with pickupAddress)',
    crossGet.status === 403,
    `status=${crossGet.status} (currently any authenticated user can read pickupAddress & claim/delivery metadata)`,
    'Medium',
    `GET /api/donations/${donationId} as unrelated donor2`
  );

  // Confirm to clean up donor's flow
  await req('POST', `/api/donations/${donationId}/confirm`, {}, ngoA.data.token);

  return { ngoA: ngoA.data.token, ngoB: ngoB.data.token, volA: volA.data.token, volB: volB.data.token, donor2: donor2.data.token, donorId };
}

async function testStateMachine(donorToken: string, ngoA: string, ngoB: string, volA: string) {
  const area = 'STATE';

  // Create fresh AVAILABLE donation
  const d1Res = await req<{ donation: { donationId: string } }>('POST', '/api/donations', makeDonationPayload(), donorToken);
  const d1 = d1Res.data.donation.donationId;

  // Illegal transitions from AVAILABLE
  const collectBeforeAssign = await req('POST', `/api/donations/${d1}/collect`, {}, volA);
  record(area, 'COLLECT before ASSIGNED -> 403/409', collectBeforeAssign.status === 409 || collectBeforeAssign.status === 403, `status=${collectBeforeAssign.status}`, 'High');

  const deliverBeforeCollect = await req('POST', `/api/donations/${d1}/deliver`, {}, volA);
  record(area, 'DELIVER before COLLECTED -> 403/409', deliverBeforeCollect.status === 409 || deliverBeforeCollect.status === 403, `status=${deliverBeforeCollect.status}`, 'High');

  const confirmBeforeDeliver = await req('POST', `/api/donations/${d1}/confirm`, {}, ngoA);
  record(area, 'CONFIRM before DELIVERED -> 403/409', confirmBeforeDeliver.status === 409 || confirmBeforeDeliver.status === 403, `status=${confirmBeforeDeliver.status}`, 'High');

  const acceptBeforeClaim = await req('POST', `/api/donations/${d1}/accept`, {}, volA);
  record(area, 'ACCEPT before CLAIMED -> 409', acceptBeforeClaim.status === 409, `status=${acceptBeforeClaim.status}`, 'High');

  // Cancel AVAILABLE, then try double cancel and claim after cancel
  const cancel1 = await req('POST', `/api/donations/${d1}/cancel`, {}, donorToken);
  record(area, 'Cancel AVAILABLE -> 200', cancel1.status === 200, `status=${cancel1.status}`, 'High');

  const cancel2 = await req('POST', `/api/donations/${d1}/cancel`, {}, donorToken);
  record(area, 'Double cancel (idempotency check) -> 409', cancel2.status === 409, `status=${cancel2.status}`, 'Low');

  const claimCancelled = await req('POST', `/api/donations/${d1}/claim`, {}, ngoA);
  record(area, 'Claim after CANCELLED -> 409', claimCancelled.status === 409, `status=${claimCancelled.status}`, 'Critical');

  // Create second donation: test claim -> double claim -> cancel after claim -> accept -> double accept
  const d2Res = await req<{ donation: { donationId: string } }>('POST', '/api/donations', makeDonationPayload(), donorToken);
  const d2 = d2Res.data.donation.donationId;

  const claim1 = await req('POST', `/api/donations/${d2}/claim`, {}, ngoA);
  record(area, 'Claim AVAILABLE -> 200', claim1.status === 200, `status=${claim1.status}`, 'Critical');

  const claimAgain = await req('POST', `/api/donations/${d2}/claim`, {}, ngoA);
  record(area, 'Repeat claim by same NGO -> 409', claimAgain.status === 409, `status=${claimAgain.status}`, 'Medium');

  const claimOther = await req('POST', `/api/donations/${d2}/claim`, {}, ngoB);
  record(area, 'Claim after CLAIMED by other NGO -> 409', claimOther.status === 409, `status=${claimOther.status}`, 'Critical');

  const cancelAfterClaim = await req('POST', `/api/donations/${d2}/cancel`, {}, donorToken);
  record(area, 'Cancel after CLAIMED -> 409', cancelAfterClaim.status === 409, `status=${cancelAfterClaim.status}`, 'High');

  const accept1 = await req('POST', `/api/donations/${d2}/accept`, {}, volA);
  record(area, 'Accept CLAIMED -> 200', accept1.status === 200, `status=${accept1.status}`, 'High');

  const accept2 = await req('POST', `/api/donations/${d2}/accept`, {}, volA);
  record(area, 'Repeat accept -> 409', accept2.status === 409, `status=${accept2.status}`, 'Low');

  const d2View = await req<{ donation: { delivery?: { pickupCode?: string } } }>('GET', `/api/donations/${d2}`, undefined, donorToken);
  const d2Code = d2View.data.donation?.delivery?.pickupCode;
  const collect1 = await req('POST', `/api/donations/${d2}/collect`, { code: d2Code }, volA);
  const collect2 = await req('POST', `/api/donations/${d2}/collect`, { code: d2Code }, volA);
  record(area, 'Repeat collect -> 409', collect1.status === 200 && collect2.status === 409, `c1=${collect1.status}, c2=${collect2.status}`, 'Low');

  const deliver1 = await req('POST', `/api/donations/${d2}/deliver`, {}, volA);
  const deliver2 = await req('POST', `/api/donations/${d2}/deliver`, {}, volA);
  record(area, 'Repeat deliver -> 409', deliver1.status === 200 && deliver2.status === 409, `d1=${deliver1.status}, d2=${deliver2.status}`, 'Low');

  const confirm1 = await req('POST', `/api/donations/${d2}/confirm`, {}, ngoA);
  const confirm2 = await req('POST', `/api/donations/${d2}/confirm`, {}, ngoA);
  record(area, 'Repeat confirm (must NOT double-count stats) -> 409', confirm1.status === 200 && confirm2.status === 409, `cf1=${confirm1.status}, cf2=${confirm2.status}`, 'Critical');
}

async function testRaces(donorToken: string) {
  const area = 'RACE';

  // Capture stats before
  const beforeStats = await req<{ stats: { packetsRescued: number; donationsCompleted: number } }>('GET', '/api/stats/impact');

  // 1. 10 NGOs claiming one donation simultaneously
  const dRace = await req<{ donation: { donationId: string } }>(
    'POST',
    '/api/donations',
    makeDonationPayload({ quantityPackets: 33 }),
    donorToken
  );
  const dRaceId = dRace.data.donation.donationId;

  const ngos = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      registerUser({ name: `Race NGO ${i}`, email: `qa-racengo-${runId}-${i}@winterwaste.local`, role: 'ngo' })
    )
  );
  const claimResponses = await Promise.all(
    ngos.map((n) => req('POST', `/api/donations/${dRaceId}/claim`, {}, n.data.token))
  );
  const wins = claimResponses.filter((r) => r.status === 200).length;
  const conflicts = claimResponses.filter((r) => r.status === 409).length;
  record(
    area,
    '10 concurrent NGOs claim -> 1x200, 9x409',
    wins === 1 && conflicts === 9,
    `wins=${wins}, 409s=${conflicts}, all=${claimResponses.map((r) => r.status).join(',')}`,
    'Critical',
    '10 parallel POST /api/donations/:id/claim'
  );

  // 2. Two volunteers accepting same claimed task
  const vol1 = await registerUser({ name: 'Race Vol 1', email: `qa-racevol1-${runId}@winterwaste.local`, role: 'volunteer' });
  const vol2 = await registerUser({ name: 'Race Vol 2', email: `qa-racevol2-${runId}@winterwaste.local`, role: 'volunteer' });
  const acceptPair = await Promise.all([
    req('POST', `/api/donations/${dRaceId}/accept`, {}, vol1.data.token),
    req('POST', `/api/donations/${dRaceId}/accept`, {}, vol2.data.token),
  ]);
  const aWins = acceptPair.filter((r) => r.status === 200).length;
  const a409 = acceptPair.filter((r) => r.status === 409).length;
  record(
    area,
    '2 concurrent volunteers accept -> 1x200, 1x409',
    aWins === 1 && a409 === 1,
    `statuses=${acceptPair.map((r) => r.status).join(',')}`,
    'Critical',
    '2 parallel POST /api/donations/:id/accept'
  );

  // Complete the race donation & verify exact stats delta
  const winVolIdx = acceptPair[0].status === 200 ? 0 : 1;
  const winVolTok = winVolIdx === 0 ? vol1.data.token : vol2.data.token;
  const winNgoIdx = claimResponses.findIndex((r) => r.status === 200);
  const winNgoTok = ngos[winNgoIdx].data.token;

  const raceDonorView = await req<{ donation: { delivery?: { pickupCode?: string } } }>('GET', `/api/donations/${dRaceId}`, undefined, donorToken);
  await req('POST', `/api/donations/${dRaceId}/collect`, { code: raceDonorView.data.donation?.delivery?.pickupCode }, winVolTok);
  await req('POST', `/api/donations/${dRaceId}/deliver`, {}, winVolTok);
  await req('POST', `/api/donations/${dRaceId}/confirm`, {}, winNgoTok);

  const afterStats = await req<{ stats: { packetsRescued: number; donationsCompleted: number } }>('GET', '/api/stats/impact');
  const dPackets = afterStats.data.stats.packetsRescued - beforeStats.data.stats.packetsRescued;
  const dDone = afterStats.data.stats.donationsCompleted - beforeStats.data.stats.donationsCompleted;
  record(
    area,
    'Stats delta exact after races (+33 packets, +1 completed)',
    dPackets === 33 && dDone === 1,
    `deltaPackets=${dPackets}, deltaCompleted=${dDone}`,
    'Critical'
  );

  // 3. Cancel vs Claim at the same moment
  const dCancelRace = await req<{ donation: { donationId: string } }>('POST', '/api/donations', makeDonationPayload(), donorToken);
  const dCancelRaceId = dCancelRace.data.donation.donationId;
  const [cancelR, claimR] = await Promise.all([
    req('POST', `/api/donations/${dCancelRaceId}/cancel`, {}, donorToken),
    req('POST', `/api/donations/${dCancelRaceId}/claim`, {}, ngos[0].data.token),
  ]);
  const ccStatuses = [cancelR.status, claimR.status].sort((a, b) => a - b);
  record(
    area,
    'Concurrent cancel vs claim -> exactly one 200 and one 409',
    ccStatuses[0] === 200 && ccStatuses[1] === 409,
    `cancel=${cancelR.status}, claim=${claimR.status}`,
    'Critical',
    'Parallel POST cancel + POST claim on same AVAILABLE donation'
  );
}

async function testTime(donorToken: string, ngoA: string) {
  const area = 'TIME';
  const now = Date.now();

  // 1. Deadline in the past
  const pastRes = await req(
    'POST',
    '/api/donations',
    makeDonationPayload({
      preparedAt: new Date(now - 60 * 60_000).toISOString(),
      pickupDeadline: new Date(now - 5 * 60_000).toISOString(),
    }),
    donorToken
  );
  record(area, 'pickupDeadline in the past -> 400', pastRes.status === 400, `status=${pastRes.status}`, 'High');

  // 2. Exceeds hot_meal 2h window
  const overHot = await req(
    'POST',
    '/api/donations',
    makeDonationPayload({
      foodType: 'hot_meal',
      preparedAt: new Date(now - 5 * 60_000).toISOString(),
      pickupDeadline: new Date(now + 125 * 60_000).toISOString(),
    }),
    donorToken
  );
  record(area, 'hot_meal >2h safety window -> 400', overHot.status === 400, `status=${overHot.status}`, 'High');

  // 3. preparedAt in the future (+1 hour)
  const futurePrep = await req(
    'POST',
    '/api/donations',
    makeDonationPayload({
      preparedAt: new Date(now + 60 * 60_000).toISOString(),
      pickupDeadline: new Date(now + 120 * 60_000).toISOString(),
    }),
    donorToken
  );
  record(area, 'preparedAt in future -> 400', futurePrep.status === 400, `status=${futurePrep.status}`, 'High');

  // 4. IST offset timestamp (+05:30) converted & stored as UTC ISO (`...Z`)
  const istPrep = '2026-12-19T15:55:00+05:30';
  const istDead = new Date(now + 90 * 60_000);
  const istDeadOffset = new Date(istDead.getTime() + 330 * 60_000).toISOString().replace('Z', '+05:30');
  const istRes = await req<{ donation: { preparedAt: string; pickupDeadline: string } }>(
    'POST',
    '/api/donations',
    makeDonationPayload({
      preparedAt: new Date(now - 10 * 60_000 + 330 * 60_000).toISOString().replace('Z', '+05:30'),
      pickupDeadline: istDeadOffset,
    }),
    donorToken
  );
  const storedUtc =
    istRes.status === 201 &&
    istRes.data.donation.preparedAt.endsWith('Z') &&
    istRes.data.donation.pickupDeadline.endsWith('Z');
  record(area, 'IST (+05:30) input normalized & stored as UTC ISO', storedUtc, `status=${istRes.status}, deadline=${istRes.data.donation?.pickupDeadline}`, 'Medium');
  void istPrep;

  // 5. Short-lived donation expiring in 12 seconds -> verify lazy expiry on GET, 409 on claim, and marketplace exclusion
  const shortRes = await req<{ donation: { donationId: string } }>(
    'POST',
    '/api/donations',
    makeDonationPayload({
      preparedAt: new Date(now - 60_000).toISOString(),
      pickupDeadline: new Date(Date.now() + 12_000).toISOString(),
    }),
    donorToken
  );
  const shortId = shortRes.data.donation?.donationId;
  if (shortId) {
    await new Promise((r) => setTimeout(r, 13_500));
    const afterGet = await req<{ donation: { effectiveStatus: string; urgency: { level: string } } }>(
      'GET',
      `/api/donations/${shortId}`,
      undefined,
      donorToken
    );
    const lazyOk = afterGet.data.donation?.effectiveStatus === 'EXPIRED' && afterGet.data.donation?.urgency?.level === 'EXPIRED';
    record(area, 'Lazy expiry on GET after deadline passes', lazyOk, `effectiveStatus=${afterGet.data.donation?.effectiveStatus}`, 'High');

    const claimExpired = await req('POST', `/api/donations/${shortId}/claim`, {}, ngoA);
    record(area, 'Claim after expiry -> 409', claimExpired.status === 409, `status=${claimExpired.status}`, 'Critical');

    const mktAfter = await req<{ items: { donationId: string }[] }>('GET', '/api/donations/marketplace?limit=50', undefined, ngoA);
    const stillVisible = mktAfter.data.items?.some((d) => d.donationId === shortId);
    record(area, 'Expired donation excluded from marketplace', !stillVisible, `stillVisible=${Boolean(stillVisible)}`, 'High');
  } else {
    record(area, 'Create short-lived donation for lazy expiry test', false, `status=${shortRes.status}`, 'High');
  }
}

async function testValidation(donorToken: string) {
  const area = 'VALIDATION';

  const cases: { name: string; payload: unknown; expected: number; severity: Severity; raw?: string }[] = [
    { name: 'Negative quantity -> 400', payload: makeDonationPayload({ quantityPackets: -5 }), expected: 400, severity: 'High' },
    { name: 'Zero quantity -> 400', payload: makeDonationPayload({ quantityPackets: 0 }), expected: 400, severity: 'High' },
    { name: 'Huge quantity (999999) -> 400', payload: makeDonationPayload({ quantityPackets: 999999 }), expected: 400, severity: 'Medium' },
    { name: 'Decimal quantity (12.5) -> 400', payload: makeDonationPayload({ quantityPackets: 12.5 }), expected: 400, severity: 'Medium' },
    { name: 'Empty description -> 400', payload: makeDonationPayload({ description: '' }), expected: 400, severity: 'Medium' },
    { name: '10,000-char description -> 400', payload: makeDonationPayload({ description: 'x'.repeat(10_000) }), expected: 400, severity: 'Medium' },
    { name: 'Missing required fields -> 400', payload: { description: 'Only desc' }, expected: 400, severity: 'High' },
    { name: 'Wrong types (quantity as string) -> 400', payload: makeDonationPayload({ quantityPackets: 'twenty' }), expected: 400, severity: 'Medium' },
    { name: '5 MB image payload -> 400', payload: makeDonationPayload({ imageData: 'data:image/jpeg;base64,' + 'A'.repeat(5_000_000) }), expected: 400, severity: 'High' },
    { name: 'Non-image data URL (text/html) -> 400', payload: makeDonationPayload({ imageData: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==' }), expected: 400, severity: 'High' },
    { name: 'Malformed JSON body -> 400', payload: undefined, raw: '{bad json', expected: 400, severity: 'Medium' },
  ];

  for (const c of cases) {
    const res = await req('POST', '/api/donations', c.payload, donorToken, c.raw);
    record(area, c.name, res.status === c.expected, `status=${res.status}`, c.severity);
  }

  // Script tag in description: API stores plain text (React escapes on render)
  const xssDesc = '<script>alert("xss")</script> Warm pulao';
  const xssRes = await req<{ donation: { description: string; donationId: string } }>(
    'POST',
    '/api/donations',
    makeDonationPayload({ description: xssDesc }),
    donorToken
  );
  record(area, 'Script tag stored safely (check frontend escapes via JSX)', xssRes.status === 201, `status=${xssRes.status}`, 'Info');
  if (xssRes.data.donation?.donationId) {
    await req('POST', `/api/donations/${xssRes.data.donation.donationId}/cancel`, {}, donorToken);
  }
}

async function testDataAndResilience(donorToken: string, ngoA: string) {
  const area = 'DATA';

  // Marketplace ordering check (soonest pickupDeadline first)
  const mkt = await req<{ items: { pickupDeadline: string; imageData?: string }[]; nextToken: string | null }>(
    'GET',
    '/api/donations/marketplace?limit=50',
    undefined,
    ngoA
  );
  const deadlines = (mkt.data.items ?? []).map((d) => Date.parse(d.pickupDeadline));
  const sorted = deadlines.every((v, i) => i === 0 || v >= deadlines[i - 1]);
  record(area, 'Marketplace ordered soonest-first by pickupDeadline', sorted, `count=${deadlines.length}`, 'Medium');

  const noImageInList = (mkt.data.items ?? []).every((d) => d.imageData === undefined);
  record(area, 'Marketplace list items contain no imageData', noImageInList, `checked=${deadlines.length}`, 'High');

  // Empty state check for freshly registered donor
  const freshDonor = await registerUser({ name: 'Empty Donor', email: `qa-ed-${runId}@winterwaste.local`, role: 'donor' });
  const freshMine = await req<{ items: unknown[]; nextToken: string | null }>('GET', '/api/donations/mine', undefined, freshDonor.data.token);
  record(area, 'Empty donor /mine returns {items:[], nextToken:null}', freshMine.status === 200 && Array.isArray(freshMine.data.items) && freshMine.data.items.length === 0 && freshMine.data.nextToken === null, `len=${freshMine.data.items?.length}`, 'Low');

  // Pagination checks: response shape + tampered nextToken -> 400
  const mktPageParam = await req<{ items: unknown[]; nextToken: string | null }>('GET', '/api/donations/marketplace?limit=2', undefined, ngoA);
  const hasShape = mktPageParam.status === 200 && Array.isArray(mktPageParam.data.items) && 'nextToken' in mktPageParam.data;
  record(
    area,
    'Marketplace supports cursor pagination ({items, nextToken})',
    hasShape,
    `items=${mktPageParam.data.items?.length}, hasNext=${Boolean(mktPageParam.data.nextToken)}`,
    'Medium'
  );

  const tamperedToken = Buffer.from(JSON.stringify({ PK: 'DONATION#x', SK: 'META', GSI1PK: 'OTHER#SCOPE', GSI1SK: '2026-01-01' })).toString('base64url');
  const badTokRes = await req('GET', `/api/donations/marketplace?nextToken=${encodeURIComponent(tamperedToken)}`, undefined, ngoA);
  record(area, 'Tampered nextToken rejected -> 400', badTokRes.status === 400, `status=${badTokRes.status}`, 'High');

  const crossOwnerTok = Buffer.from(JSON.stringify({ PK: 'NOTIF#other-user', SK: '2026-01-01#x' })).toString('base64url');
  const badNotifTokRes = await req('GET', `/api/notifications?nextToken=${encodeURIComponent(crossOwnerTok)}`, undefined, ngoA);
  record(area, 'Cross-owner notification nextToken rejected -> 400', badNotifTokRes.status === 400, `status=${badNotifTokRes.status}`, 'High');

  // Resilience: 50 sequential requests
  const resArea = 'RESILIENCE';
  const latencies: number[] = [];
  let failures = 0;
  for (let i = 0; i < 50; i++) {
    const r = await req('GET', '/api/localities');
    latencies.push(r.ms);
    if (r.status !== 200) failures += 1;
  }
  const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
  const max = Math.max(...latencies);
  record(resArea, '50 sequential GET /api/localities succeed', failures === 0, `failures=${failures}, avg=${avg}ms, max=${max}ms`, 'High');

  // Frontend static checks (XSS + auth error handling)
  const feArea = 'FRONTEND_STATIC';
  const feDir = path.join(process.cwd(), 'frontend', 'src');
  let dangerousHtmlFound = false;
  function scanDir(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanDir(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const src = fs.readFileSync(full, 'utf8');
        if (src.includes('dangerouslySetInnerHTML') || src.includes('innerHTML')) {
          dangerousHtmlFound = true;
        }
      }
    }
  }
  scanDir(feDir);
  record(feArea, 'No dangerouslySetInnerHTML / innerHTML in frontend', !dangerousHtmlFound, `found=${dangerousHtmlFound}`, 'Critical');

  const authCtx = fs.readFileSync(path.join(feDir, 'context', 'AuthContext.tsx'), 'utf8');
  const clearsOnAnyError = /catch\s*\{\s*clearSession\(\);/.test(authCtx);
  record(
    feArea,
    'AuthContext only clears session on 401 (not network/500 API-down)',
    !clearsOnAnyError,
    clearsOnAnyError
      ? 'catch { clearSession(); } logs users out if SAM API is temporarily unreachable during page refresh'
      : 'clears only on 401',
    'High',
    'Refresh /ngo while sam local start-api is stopped -> AuthContext clears localStorage token and bounces to /login'
  );
  void donorToken;
}

async function main() {
  console.log(`Running WinterWaste QA suite against ${BASE_URL} (runId=${runId})\n`);
  const { donorToken, donorId } = await testAuth();
  const { ngoA, ngoB, volA } = await testAuthorization(donorToken, donorId);
  await testStateMachine(donorToken, ngoA, ngoB, volA);
  await testRaces(donorToken);
  await testTime(donorToken, ngoA);
  await testValidation(donorToken);
  await testDataAndResilience(donorToken, ngoA);

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed);
  console.log(`\nSUMMARY: ${passed}/${results.length} passed, ${failed.length} failed.`);

  const outJson = path.join(process.cwd(), 'scripts', 'qa', 'last-results.json');
  fs.writeFileSync(outJson, JSON.stringify({ runId, baseUrl: BASE_URL, results }, null, 2), 'utf8');
  console.log(`Wrote ${outJson}`);
}

main().catch((err) => {
  console.error('QA suite crashed:', err);
  process.exit(1);
});
