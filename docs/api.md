# API Reference

All routes are served by AWS SAM Local (`http://127.0.0.1:3000`) and proxied by Vite at `/api`.
Authenticated endpoints require `Authorization: Bearer <jwt>`. Role and user ID always come from the verified token.

## Auth (`authFn`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Roles allowed: `donor`, `ngo`, `volunteer` (`admin` rejected with `400`). Returns `201 { token, user }` or `409` if email exists. |
| `POST` | `/api/auth/login` | Public | Returns `200 { token, user }` or `401`. |
| `GET` | `/api/auth/me` | Any | Returns `200 { user }`. |

## Donations (`donationsFn`)

| Method | Path | Role | Notes |
|---|---|---|---|
| `POST` | `/api/donations` | `donor` | Validates Zod schema, safety window (`hot_meal` 2h, `bakery` 12h, `packaged` 24h, `raw_produce` 48h), and ≤150 KB JPEG data URL. Returns `201`. |
| `GET` | `/api/donations/marketplace` | `ngo`, `admin` | GSI1 soonest-first query with optional `?foodType=&dietaryTag=&area=&urgency=&source=`. Excludes expired items lazily. Attaches NGO `match` score + `why` for NGO callers. |
| `GET` | `/api/donations/mine` | `donor` | Donor's listings via GSI2. |
| `GET` | `/api/donations/:id` | Any | Full donation + `claim` + `delivery` + lazy `effectiveStatus` + `urgency`. |
| `GET` | `/api/donations/:id/matches` | `donor` (owner), `admin` | Ranked NGOs from `DIR#NGO` using haversine distance (50%), capacity fit (25%), diet match (15%), and `nightShelter` bonus for `hot_meal` (10%). |
| `POST` | `/api/donations/:id/cancel` | `donor` (owner) | Only allowed while `AVAILABLE`; returns `409` otherwise, `403` for non-owners. |

## Claims & Delivery (`claimsFn`)

| Method | Path | Role | Notes |
|---|---|---|---|
| `POST` | `/api/donations/:id/claim` | `ngo` | Atomic `TransactWriteItems` `AVAILABLE → CLAIMED` with `pickupDeadline > now`. Returns `409` on race or expiry. |
| `GET` | `/api/claims/mine` | `ngo` | Claimed donations via GSI2. |
| `GET` | `/api/tasks/open` | `volunteer` | `CLAIMED` donations waiting for a volunteer (`GSI1PK = MKT#CLAIMED`). |
| `GET` | `/api/tasks/mine` | `volunteer` | Assigned/completed deliveries via GSI2. |
| `POST` | `/api/donations/:id/accept` | `volunteer` | Atomic `CLAIMED → ASSIGNED`. |
| `POST` | `/api/donations/:id/collect` | assigned `volunteer` | `ASSIGNED → COLLECTED` (`403` if another volunteer). |
| `POST` | `/api/donations/:id/deliver` | assigned `volunteer` | `COLLECTED → DELIVERED` (`403` if another volunteer). |
| `POST` | `/api/donations/:id/confirm` | claiming `ngo` | Atomic `DELIVERED → COMPLETED` + `STATS#GLOBAL` counter `ADD` + idempotent active user tracking. |

## Stats, Localities & Notifications (`statsNotifFn`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/localities` | Public | Seeded Kanpur & Lucknow localities with coordinates. |
| `GET` | `/api/stats/impact` | Public | Reads `STATS#GLOBAL/COUNTERS` only. Returns `{ stats, includesDemoSeed }`. |
| `GET` | `/api/notifications` | Any | Up to 50 newest notifications + `unreadCount`. |
| `POST` | `/api/notifications/:id/read` | Owner | Marks one notification read. |
| `POST` | `/api/notifications/read-all` | Any | Marks all unread notifications read for the caller. |

## Error Codes

`400` validation/safety-window error · `401` missing/invalid/expired token · `403` wrong role or ownership · `404` missing entity · `409` state-machine conflict, claim race, or duplicate email.
