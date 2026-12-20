# WinterWaste

Rescue surplus festive-season food for night shelters while it is still hot and safe.

![AWS SAM](https://img.shields.io/badge/AWS%20SAM-1.175-FF9900?logo=amazonaws&logoColor=white)
![AWS Lambda](https://img.shields.io/badge/AWS%20Lambda-nodejs20.x%20(local)-FF9900?logo=awslambda&logoColor=white)
![DynamoDB Local](https://img.shields.io/badge/DynamoDB-Local%20Docker-4053D6?logo=amazondynamodb&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline%20Shell-1B4332)
![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80%20(393%20keys)-C97A2B)
![Tests](https://img.shields.io/badge/tests-52%20passed%20(12%20files)-2D6A4F)

<!-- TODO: replace with live demo and walkthrough video URLs before submission -->
**Demo video:** *TODO: add video URL* &nbsp;|&nbsp; **Live demo:** *TODO: local-only today (see Quick Start)* &nbsp;|&nbsp; **Docs:** [API](docs/api.md) · [Schema](docs/database-schema.md) · [AWS Migration](docs/aws-migration.md) · [QA Report](docs/qa-report.md) &nbsp;|&nbsp; **Pilot:** [Pilot Guide](docs/pilot-guide.md)

---

![WinterWaste Landing Page](docs/screenshots/01-landing.png)

| Donor Dashboard & Handoff Code | NGO Marketplace & Urgency | Volunteer Delivery & Code Entry |
| :---: | :---: | :---: |
| ![Donor](docs/screenshots/02-donor.png) | ![NGO Marketplace](docs/screenshots/03-ngo-marketplace.png) | ![Volunteer](docs/screenshots/05-volunteer-handoff.png) |

*(Screenshot files are listed in [docs/screenshots/NEEDED.md](docs/screenshots/NEEDED.md) until captured from the running app.)*

---

## The problem

Winter weddings, hotel buffets, Christmas/New Year dinners, and restaurants regularly end the night with freshly cooked surplus food. At the same time, people sleeping outdoors or in night shelters face the coldest hours of the year. Moving hot meals safely requires tight time limits: if food sits too long without temperature control, it cannot be served. WinterWaste coordinates donors, NGOs, night shelters, and volunteers around deterministic pickup windows, race-free claiming, and verified handoffs.

### Who it's for

| Role | What they do in WinterWaste |
|---|---|
| **Donors** | Weddings, hotel buffets, festive parties, restaurants, and home kitchens post surplus food with safety fields, view ranked NGO matches, and share a 4-digit pickup code at handoff. |
| **NGOs & Night Shelters** | Browse soonest-expiring listings, claim donations atomically, track volunteer delivery, and confirm receipt to update global impact counters. |
| **Volunteers** | Accept claimed pickups, enter the donor's 4-digit handoff code to mark food collected, and deliver it warm to the NGO (food details stay read-only). |

---

## How it works

```mermaid
sequenceDiagram
    actor Donor
    participant API as SAM Local API (Lambdas)
    participant DDB as DynamoDB Local
    actor NGO
    actor Volunteer

    Donor->>API: POST /api/donations (foodType, safety window, image)
    API->>DDB: Put META (GSI1=MKT#AVAILABLE) + IMAGE
    NGO->>API: POST /api/donations/:id/claim
    API->>DDB: TransactWriteItems (Put CLAIM + Update AVAILABLE->CLAIMED)
    DDB-->>API: 200 OK (or 409 if another NGO won)
    Volunteer->>API: POST /api/donations/:id/accept
    API->>DDB: Put DELIVERY (crypto 4-digit pickupCode) + Update ASSIGNED
    Donor->>API: GET /api/donations/mine
    API-->>Donor: Shows 4-digit pickupCode (donor-only)
    Donor-->>Volunteer: Shares 4-digit code in person
    Volunteer->>API: POST /api/donations/:id/collect { code }
    API->>DDB: Verify code (3 tries / 5m lock) -> COLLECTED
    Volunteer->>API: POST /api/donations/:id/deliver -> DELIVERED
    NGO->>API: POST /api/donations/:id/confirm
    API->>DDB: TransactWriteItems -> COMPLETED + ADD STATS#GLOBAL
```

---

## ❄️ Built for winter

| Winter feature | How it works |
|---|---|
| **Hot-meal 2-hour safety window** | `hot_meal` listings enforce `pickupDeadline - preparedAt ≤ 2h` (`bakery` 12h, `packaged` 24h, `raw_produce` 48h). Longer windows return `400`. |
| **Live minutes countdown** | `UrgencyBadge` shows a live countdown (e.g. `Pick up within 1h 20m`) and marks overdue items `EXPIRED` lazily on every read. |
| **Night-shelter ranking boost** | NGOs flagged `nightShelter: true` receive a `+10 pt` (`0.10`) ranking bonus on `hot_meal` donations, alongside distance, capacity, and diet fit. |
| **Winter & festive sources** | Structured donor sources (`wedding`, `hotel_buffet`, `festive_party`, `restaurant`, `home_kitchen`) across 14 Kanpur & Lucknow localities. |
| **Urgency colour tiers** | `GREEN` (>50% window left), `YELLOW` (≤50%), `RED` (≤20% or <30 min left), `EXPIRED` (deadline passed). |
| **Hindi & English (`EN \| हिन्दी`)** | Full UI, validation errors, and key-based notifications in natural Hindi and English with bundled `@fontsource` Noto Sans Devanagari and `Asia/Kolkata` timestamps. |
| **Installable PWA** | Static shell, fonts, and `offline.html` precached for offline resilience with an offline banner; `/api` responses are never cached. |

---

## Key features

- **4-digit Pickup Handoff Code:** Generated with `node:crypto.randomInt` on volunteer assignment and returned **only** to the owning donor (`sanitizeDeliveryForRole`). Volunteers get 3 attempts before a 5-minute conditional `lockedUntil` lock (`423`). See [Donor screenshot](docs/screenshots/02-donor.png) and [Volunteer screenshot](docs/screenshots/05-volunteer-handoff.png).
- **Winter Guide (rule-based assistant):** Floating bilingual guided assistant (no LLM/network calls) that computes the user's current journey step from live API data (`computeJourneyStep`) and searches a 25-entry EN/HI FAQ.
- **Race-free Atomic Claims:** `TransactWriteItems` ensures two NGOs claiming simultaneously yield one `200` and one `409`. See [NGO Marketplace screenshot](docs/screenshots/03-ngo-marketplace.png).
- **NGO Matching with plain-language "why":** Scores NGOs on haversine distance (50%), capacity fit (25%), diet match (15%), and `nightShelter` hot-meal boost (10%).
- **Pilot Mode:** Optional `PILOT_INVITE_CODE` gate, DynamoDB TTL rate limiting (`30` writes/min per user, `10` signups/hr per IP), in-app feedback modal + `/admin/feedback`, `npm run export-pilot`, and `-Persist` / `-Pilot` switches in [scripts/start-local.ps1](scripts/start-local.ps1).

---

## Architecture

```mermaid
flowchart LR
    Browser["React + TypeScript PWA (:5173 / :4173)"] -->|/api proxy| SAM["AWS SAM Local HTTP API (:3000)"]
    SAM --> Auth["authFn"]
    SAM --> Donations["donationsFn"]
    SAM --> Claims["claimsFn"]
    SAM --> Stats["statsNotifFn"]
    Expire["npm run expire (sam local invoke)"] --> ExpiryFn["expiryFn"]
    Auth & Donations & Claims & Stats & ExpiryFn -->|http://host.docker.internal:8000| DDB["DynamoDB Local (:8000)<br/>winterwaste-dynamodb"]
    Scripts["Host scripts (create-table / seed / smoke / export)"] -->|http://localhost:8000| DDB
```

### Where AWS fits

Status legend: **Running locally** · **In SAM template (not deployed)** · **Deployed** · **Roadmap**

| Service | What it does here | Status |
|---|---|---|
| **AWS SAM CLI** | Validates `template.yaml`, bundles 5 TypeScript Lambdas via `esbuild`, and runs HTTP API + Lambda containers locally. | Running locally |
| **AWS Lambda** | 5 grouped `nodejs20.x` handlers (`authFn`, `donationsFn`, `claimsFn`, `statsNotifFn`, `expiryFn`) executed in Docker by SAM CLI. | Running locally + In SAM template (not deployed) |
| **API Gateway HTTP API** | `AWS::Serverless::HttpApi` routes `/api/*` with CORS and least-privilege IAM policies per function. | In SAM template (not deployed) |
| **Amazon DynamoDB** | Single-table design (`WinterWasteTable`) with `GSI1`, `GSI2`, `TransactWriteItems`, conditional writes, and `ttl`. | Running locally (Docker `amazon/dynamodb-local`) + In SAM template (not deployed) |
| **Amazon EventBridge** | `Schedule: rate(5 minutes)` rule for `ExpiryFunction`; invoked manually locally via `npm run expire`. | In SAM template (not deployed) |
| **Amazon CloudWatch** | Standard Lambda `console` logs captured locally in SAM CLI output. | Roadmap (on AWS deploy) |
| **Amazon Cognito** | Replace `LocalJwtProvider` (`AuthProvider` interface) with User Pools + HTTP API JWT authorizer. | Roadmap |
| **Amazon S3** | Replace `DONATION#<id>/IMAGE` (`StorageAdapter` interface) with S3 presigned POST uploads. | Roadmap |
| **Amazon SNS / SES** | Fan out in-app DynamoDB notifications to SMS/email alerts. | Roadmap |
| **Amazon Bedrock** | Optional LLM Q&A backend behind the rule-based Winter Guide. | Roadmap |
| **AWS Amplify** | Host the static React + Vite PWA frontend with HTTPS. | Roadmap |

---

## Engineering highlights

<details>
<summary>Click to expand database design, state machine, concurrency, security, and pagination details</summary>

1. **Single-Table DynamoDB Design (zero Scans in handlers):**
   - `USER#<id>/PROFILE` + `EMAIL#<email>/LOOKUP` (transactional email uniqueness) + `DIR#NGO` (scan-free NGO matching).
   - `DONATION#<id>/META` + separate `DONATION#<id>/IMAGE` (keeps GSI1/GSI2 items small; list responses never include `imageData`; fetched on demand via `GET /api/donations/:id/image`).
   - `DONATION#<id>/CLAIM`, `DONATION#<id>/DELIVERY`, `NOTIF#<userId>/<sk>`, `FEEDBACK#<id>/META`, `RATELIMIT#<scope>#<id>/BUCKET#<n>`, and `STATS#GLOBAL/COUNTERS`.
   - `GSI1` (`MKT#AVAILABLE` / `MKT#CLAIMED` / `FEEDBACK#ALL`), `GSI2` (`OWNER#<userId>`). See [docs/database-schema.md](docs/database-schema.md).
2. **State Machine & Conditional Writes:**
   - `AVAILABLE → CLAIMED → ASSIGNED → COLLECTED → DELIVERED → COMPLETED`, with side exits `CANCELLED` (donor while `AVAILABLE`) and `EXPIRED`.
   - Every transition checks expected status and ownership via DynamoDB `ConditionExpression`.
3. **Atomic Transactions:**
   - `AVAILABLE → CLAIMED` uses `TransactWriteItems` (`Put CLAIM` + `Update META` with `pickupDeadline > now`).
   - `DELIVERED → COMPLETED` atomically updates `META`, `CLAIM.confirmedAt`, and `ADD` counters on `STATS#GLOBAL` (no table scans).
4. **Cursor Pagination:**
   - Default `limit=20`, capped at `50`; `nextToken` is base64url JSON of `LastEvaluatedKey`, validated with Zod and checked against the caller's partition/index (`400` if tampered). Handlers loop internally across DynamoDB 1 MB page boundaries.
5. **Rate Limiting & Handoff Security:**
   - DynamoDB TTL buckets enforce `30` writes/min per user and `10` registrations/hr per client IP (`CF-Connecting-IP` → `X-Forwarded-For` → `sourceIp`).
   - `pickupCode` is generated with `node:crypto.randomInt`, stored on `DELIVERY`, returned only to the owning donor, and locked for 5 minutes after 3 wrong attempts.
6. **Role & Ownership Enforcement:**
   - JWTs are signed with `HS256` using `JWT_SECRET` from `env.json`; role and `userId` always come from the verified token, never request bodies.

</details>

---

## Quick start (Windows PowerShell)

**Prerequisites:** Node.js 20+, Git, Docker Desktop (running), AWS SAM CLI (`1.175+`).

Terminal 1 (starts DynamoDB Local, creates table, seeds demo data, runs `sam build`, starts SAM Local API on `:3000`):
```powershell
git clone https://github.com/Sh-git07/WinterWaste.git
cd WinterWaste
npm install
npm --prefix frontend install
.\scripts\start-local.ps1
```

Terminal 2 (starts Vite PWA dev server on `:5173` proxying `/api` → `http://127.0.0.1:3000`):
```powershell
cd WinterWaste\frontend
npm run dev
```

Open **http://localhost:5173**. Seeded local demo credentials are written to [docs/demo-accounts.md](docs/demo-accounts.md) when `npm run seed` runs.

---

## Testing and quality

| Check | Command | Latest verified result |
|---|---|---|
| **Unit tests** | `npm test` | **52 passed** across **12 test files** (claim race, state machine, safety window, urgency, matching, pagination, i18n parity, handoff code, Winter Guide journey & state, collect error mapping, rate limiting) |
| **i18n parity** | `npm run i18n:check` | **PASSED — 393 keys** match between [en.json](frontend/src/locales/en.json) and [hi.json](frontend/src/locales/hi.json) |
| **SAM template** | `sam validate --region ap-south-1` | **Valid SAM Template** |
| **End-to-end smoke** | `npm run smoke` | **17 checks** in [scripts/smoke.ts](scripts/smoke.ts) (last run on commit `98edd93` passed all 17; requires Docker Desktop running for SAM Local) |
| **Adversarial QA** | `npx tsx scripts/qa/run-qa.ts` | **68 / 68 passed** — see [docs/qa-report.md](docs/qa-report.md) |

---

## Pilot

To let real testers try WinterWaste safely over a temporary Cloudflare Tunnel, `start-local.ps1 -Persist -Pilot` serves the production PWA build on port `4173` backed by a persistent DynamoDB Docker volume, optional `PILOT_INVITE_CODE`, DynamoDB TTL rate limits, an in-app feedback modal, and `npm run export-pilot`. See [docs/pilot-guide.md](docs/pilot-guide.md).

### Pilot results

| Metric | Value |
|---|---|
| **Number of testers** | <!-- TODO: fill after pilot --> |
| **Roles tested** | <!-- TODO: fill after pilot --> |
| **Top findings** | <!-- TODO: fill after pilot --> |
| **Changes made** | <!-- TODO: fill after pilot --> |

---

## Honest limitations and roadmap

- **Local-only today:** Everything executes on your machine (`sam local start-api` + `amazon/dynamodb-local`); nothing is deployed to AWS cloud yet.
- **Auth, images, notifications, and assistant:** Auth uses app-level HS256 JWTs (`LocalJwtProvider`), not Cognito; photos are compressed to ≤150 KB JPEGs stored in DynamoDB (`DONATION#<id>/IMAGE`), not S3; notifications are in-app DynamoDB items, not SNS/SES; and the Winter Guide is a deterministic rule-based assistant, not an LLM.
- **DynamoDB Local persistence:** Default startup uses `-inMemory` (restarting the container wipes data); use `.\scripts\start-local.ps1 -Persist` to keep data in a Docker volume.
- **Cloud migration path:** See [docs/aws-migration.md](docs/aws-migration.md) for swapping in Cognito, S3 presigned POST, SNS/SES, Amplify, and optional Amazon Bedrock.

---

## Repository structure

```text
WinterWaste/
├── template.yaml              # AWS SAM template (HTTP API, 5 Lambdas, DynamoDB + TTL, EventBridge)
├── env.example.json           # Local SAM parameters template (env.json is gitignored)
├── backend/src/
│   ├── handlers/              # authFn, donationsFn, claimsFn, statsNotifFn, expiryFn
│   ├── domain/                # stateMachine, safety, urgency, matching, localities, schemas
│   ├── services/              # handoffCode, rateLimit, notifications, storage, stats, expiry
│   ├── lib/                   # db, auth, pagination, router, http, config
│   └── __tests__/             # 12 Vitest unit test suites (52 tests)
├── frontend/src/
│   ├── pages/                 # Landing, Login, Register, Donor, Ngo, Volunteer, Impact, Notifications, AdminFeedback
│   ├── components/            # DonationCard, WinterGuide, FeedbackModal, OfflineBanner, InstallAppButton, ...
│   ├── guide/                 # Deterministic journeys, guideState, 25-entry EN/HI FAQs
│   └── locales/               # en.json & hi.json (393 keys each)
├── scripts/                   # start-local.ps1, create-table.ts, seed.ts, smoke.ts, export-pilot.ts, qa/
└── docs/                      # api.md, database-schema.md, aws-migration.md, pilot-guide.md, qa-report.md, demo-script.md
```

---

## License

MIT — see [LICENSE](LICENSE).

## Author

**Shikha Agnihotri** · GitHub: [@Sh-git07](https://github.com/Sh-git07) · Built solo for the Winter Hacks hackathon.
