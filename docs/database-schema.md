# DynamoDB Single-Table Schema (`WinterWasteTable`)

All application data lives in a single table (`PAY_PER_REQUEST` in `template.yaml`, created locally by [scripts/create-table.ts](../scripts/create-table.ts)). **Zero `Scan` operations** exist anywhere in Lambda handlers.

## Keys & Indexes

| Key | Attribute | Type |
|---|---|---|
| Table Partition Key | `PK` | `S` |
| Table Sort Key | `SK` | `S` |
| `GSI1` PK / SK | `GSI1PK` / `GSI1SK` | `S` / `S` (`ProjectionType: ALL`) |
| `GSI2` PK / SK | `GSI2PK` / `GSI2SK` | `S` / `S` (`ProjectionType: ALL`) |

## Entity Patterns

| Entity | PK | SK | GSI1PK / GSI1SK | GSI2PK / GSI2SK | Notes |
|---|---|---|---|---|---|
| User Profile | `USER#<userId>` | `PROFILE` | — | — | `role`, `name`, `email`, `passwordHash` (scrypt), `lat`, `lng`, `area`, `nightShelter`, `capacityPerDay`, `dietPrefs`, `createdAt` |
| Email Lookup | `EMAIL#<email>` | `LOOKUP` | — | — | Enforces unique emails via `attribute_not_exists(PK)` in `TransactWriteItems` |
| NGO Directory | `DIR#NGO` | `USER#<userId>` | — | — | Lets `GET /api/donations/:id/matches` rank NGOs with a single `Query` (no Scan) |
| Donation | `DONATION#<id>` | `META` | `MKT#AVAILABLE` or `MKT#CLAIMED` / `<pickupDeadline>` *(sparse; removed on ASSIGNED/CANCELLED/EXPIRED/COMPLETED)* | `OWNER#<donorId>` / `<createdAt>` | Food fields, `status`, `preparedAt`, `pickupDeadline`, `storageMethod`, `allergens`, `dietaryTags`, `hasImage` (boolean), `isDemoSeed` |
| Donation Image | `DONATION#<id>` | `IMAGE` | — | — | `imageData` (≤150 KB JPEG data URL), `contentType`, `createdAt` |
| Claim | `DONATION#<id>` | `CLAIM` | — | `OWNER#<ngoId>` / `<claimedAt>` | Created atomically alongside `AVAILABLE → CLAIMED` update |
| Delivery | `DONATION#<id>` | `DELIVERY` | — | `OWNER#<volunteerId>` / `<assignedAt>` | `assignedAt`, `collectedAt`, `deliveredAt`, `pickupCode` (4-digit, donor-only), `pickupCodeConsumed`, `pickupCodeAttempts`, `lockedUntil` |
| Notification | `NOTIF#<userId>` | `<isoTs>#<shortId>` *(or `DEADLINE#<donationId>`)* | — | — | `type`, `titleKey`, `messageKey`, `params`, `read`, `createdAt` |
| Feedback | `FEEDBACK#<id>` | `META` | `FEEDBACK#ALL` / `<createdAt>` | — | `rating` (1–5), `comment` (≤500 chars), `role`, `page`, `createdAt` |
| Rate Limit | `RATELIMIT#<scope>#<id>` | `BUCKET#<epochBucket>` | — | — | `requestCount`, `ttl` (epoch seconds for DynamoDB TTL auto-expiry) |
| Global Stats | `STATS#GLOBAL` | `COUNTERS` | — | — | Atomic `ADD`: `packetsRescued`, `donationsCompleted`, `deliveriesCompleted`, `activeDonors`, `activeNgos`, `activeVolunteers`, `hasDemoSeed` |
| Active Actor Marker | `ACTIVE#<role>` | `<userId>` | — | — | Conditional `Put` prevents double-counting active users on repeat completions |
| Seed Marker | `SEED#MARKER` | `STATS` | — | — | Keeps `scripts/seed.ts` idempotent across reruns |

## Access Patterns

1. **Login by email:** `GetItem(EMAIL#<email>, LOOKUP)` → `GetItem(USER#<userId>, PROFILE)`.
2. **Marketplace (soonest-first):** `Query(GSI1, GSI1PK = 'MKT#AVAILABLE' AND GSI1SK > now, ScanIndexForward = true)`.
3. **Expiry sweep:** `Query(GSI1, GSI1PK = 'MKT#AVAILABLE' AND GSI1SK <= now)`.
4. **Open volunteer tasks:** `Query(GSI1, GSI1PK = 'MKT#CLAIMED', ScanIndexForward = true)`.
5. **Donor's donations / NGO's claims / Volunteer's tasks:** `Query(GSI2, GSI2PK = 'OWNER#<userId>', ScanIndexForward = false)` filtered by `SK`.
6. **Donation details + timeline:** `Query(PK = 'DONATION#<id>')` returns `META`, `CLAIM`, and `DELIVERY` in one query.
7. **NGO matching (no Scan):** `Query(PK = 'DIR#NGO')`.
8. **Notifications:** `Query(PK = 'NOTIF#<userId>', ScanIndexForward = false, Limit = 50)`.
9. **Impact page:** Single `GetItem(STATS#GLOBAL, COUNTERS)`.

## Conditional Writes & State Machine

- `AVAILABLE → CLAIMED`: `TransactWriteItems` — `Put(CLAIM, attribute_not_exists(PK))` + `Update(META, status = AVAILABLE AND pickupDeadline > now)`. Contended claims produce `TransactionCanceledException` → HTTP `409`.
- `AVAILABLE → CANCELLED`: `status = AVAILABLE AND donorId = :caller`.
- `AVAILABLE → EXPIRED`: `status = AVAILABLE` (executed by `expiryFn`; reads also compute lazy `effectiveStatus`).
- `CLAIMED → ASSIGNED`: `TransactWriteItems` — `Put(DELIVERY, attribute_not_exists(PK))` with random 4-digit `pickupCode` + `Update(META, status = CLAIMED)`.
- `ASSIGNED → COLLECTED`: Validates 4-digit `pickupCode`. Up to 3 wrong attempts; 3rd wrong attempt sets `lockedUntil` (+5 min) via conditional `UpdateItem` (`attribute_not_exists(lockedUntil) OR lockedUntil <= :now`). Correct code atomically sets `collectedAt`, `pickupCodeConsumed = true`, and removes `pickupCode` & `lockedUntil`.
- `COLLECTED → DELIVERED`: `status = COLLECTED AND volunteerId = :caller`.
- `DELIVERED → COMPLETED`: `TransactWriteItems` — `Update(META, status = DELIVERED AND claimedByNgoId = :caller)` + `Update(CLAIM.confirmedAt)` + atomic `ADD` on `STATS#GLOBAL`.
