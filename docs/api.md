# API Reference

All routes are served by AWS SAM Local (`http://127.0.0.1:3000`) and proxied by Vite at `/api`.
Authenticated endpoints require `Authorization: Bearer <jwt>`. Role and user ID always come from the verified token.

## Auth (`authFn`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Roles allowed: `donor`, `ngo`, `volunteer` (`admin` rejected with `400`). Checks `PILOT_INVITE_CODE` if configured (`403 INVALID_INVITE_CODE`). Rate-limited (`10/hr` per client IP → `429`). Returns `201 { token, user }`. |
| `POST` | `/api/auth/login` | Public | Returns `200 { token, user }` or `401`. |
| `GET` | `/api/auth/me` | Any | Returns `200 { user }`. |

## Donations (`donationsFn`)

| Method | Path | Role | Notes |
|---|---|---|---|
| `POST` | `/api/donations` | `donor` | Validates Zod schema, safety window (`hot_meal` 2h, `bakery` 12h, `packaged` 24h, `raw_produce` 48h), and ≤150 KB JPEG data URL. Images are stored in a separate item `DONATION#<id>/IMAGE` (`META` stores `hasImage: boolean`, never `imageData`). Returns `201`. |
| `GET` | `/api/donations/marketplace` | `ngo`, `admin` | GSI1 soonest-first query with `?limit=20&nextToken=&foodType=&dietaryTag=&area=&urgency=&source=`. Returns `{ items, nextToken, disclaimer }`. `limit` defaults to `20`, capped at `50`. Never includes `imageData`. |
| `GET` | `/api/donations/mine` | `donor` | Donor's listings via GSI2. Supports `?limit=&nextToken=`. Returns `{ items, nextToken }`. Never includes `imageData`. |
| `GET` | `/api/donations/:id` | Authorized | Owner donor, claiming NGO, assigned volunteer, `admin`, NGO viewing `AVAILABLE`, or volunteer viewing `CLAIMED` (`403` otherwise). Includes `imageData` (reads `IMAGE` item with legacy inline fallback). |
| `GET` | `/api/donations/:id/image` | Authorized | Same authz as `GET /api/donations/:id`. Returns `{ donationId, imageData, contentType }` from `DONATION#<id>/IMAGE` (legacy inline fallback) or `404` if none. |
| `GET` | `/api/donations/:id/matches` | `donor` (owner), `admin` | Ranked NGOs from `DIR#NGO` using haversine distance (50%), capacity fit (25%), diet match (15%), and `nightShelter` bonus for `hot_meal` (10%). |
| `POST` | `/api/donations/:id/cancel` | `donor` (owner) | Only allowed while `AVAILABLE`; returns `409` otherwise, `403` for non-owners. |

## Claims & Delivery (`claimsFn`)

| Method | Path | Role | Notes |
|---|---|---|---|
| `POST` | `/api/donations/:id/claim` | `ngo` | Atomic `TransactWriteItems` `AVAILABLE → CLAIMED` with `pickupDeadline > now`. Returns `409` on race or expiry. |
| `GET` | `/api/claims/mine` | `ngo` | Claimed donations via GSI2. Supports `?limit=&nextToken=`. Returns `{ items, nextToken }` (no `imageData`). |
| `GET` | `/api/tasks/open` | `volunteer` | `CLAIMED` donations waiting for a volunteer (`GSI1PK = MKT#CLAIMED`). Supports `?limit=&nextToken=`. Returns `{ items, nextToken }` (no `imageData`). |
| `GET` | `/api/tasks/mine` | `volunteer` | Assigned/completed deliveries via GSI2. Supports `?limit=&nextToken=`. Returns `{ items, nextToken }` (no `imageData`). |
| `POST` | `/api/donations/:id/accept` | `volunteer` | Atomic `CLAIMED → ASSIGNED`. Generates 4-digit `pickupCode` on `DELIVERY` (never returned to volunteer/NGO). |
| `POST` | `/api/donations/:id/collect` | assigned `volunteer` | Requires `{ code: "4827" }`. Wrong code → `400` with `remainingAttempts`; 3 wrong attempts lock for 5 min (`423` while locked). Correct code → `COLLECTED`. |
| `POST` | `/api/donations/:id/deliver` | assigned `volunteer` | `COLLECTED → DELIVERED` (`403` if another volunteer). |
| `POST` | `/api/donations/:id/confirm` | claiming `ngo` | Atomic `DELIVERED → COMPLETED` + `STATS#GLOBAL` counter `ADD` + idempotent active user tracking. |

## Stats, Localities & Notifications (`statsNotifFn`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/config` | Public | Returns `{ inviteRequired: boolean }`. |
| `GET` | `/api/localities` | Public | Seeded Kanpur & Lucknow localities with coordinates. |
| `GET` | `/api/stats/impact` | Public | Reads `STATS#GLOBAL/COUNTERS` only. Returns `{ stats, includesDemoSeed }`. |
| `GET` | `/api/notifications` | Any | Supports `?limit=&nextToken=`. Returns `{ items, nextToken, unreadCount }`. |
| `POST` | `/api/notifications/:id/read` | Owner | Marks one notification read. |
| `POST` | `/api/notifications/read-all` | Any | Marks all unread notifications read for the caller. |
| `POST` | `/api/feedback` | Public / Any | Submits `{ rating: 1..5, comment, page }`; auto-attaches `role` from JWT (or `visitor`). |
| `GET` | `/api/admin/feedback` | `admin` | Paginated feedback list (`?limit=&nextToken=&rating=&role=`). |

> **Pagination rules:** `limit` defaults to `20`, max `50` (values above `50` are capped; non-positive or non-integer values return `400`). `nextToken` is base64url JSON of DynamoDB `LastEvaluatedKey`, validated with Zod and scoped to the caller's partition/index (`400` if tampered or cross-owner). Handlers loop internally so a 1 MB DynamoDB page boundary never drops results. *(Note: this repository does not have an admin feedback endpoint.)*

## Error Codes

`400` validation/safety-window/wrong-code error · `401` missing/invalid/expired token · `403` wrong role/ownership/invite code · `404` missing entity · `409` state-machine conflict/claim race/duplicate email · `423` pickup code locked (5 min) · `429` rate limited (`Retry-After` header).
