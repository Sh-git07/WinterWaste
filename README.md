# WinterWaste

Rescue surplus food from winter weddings, hotel buffets, Christmas/New Year parties, restaurants, and home kitchens — and get it to NGOs and night shelters while hot food is still safe and people are coldest.

Built for the Winter Hacks hackathon using **real AWS Lambda handlers executed locally by AWS SAM CLI** against **DynamoDB Local** in Docker. **Local-only**: no AWS cloud credentials, no `sam deploy`, no live cloud resources.

---

## Architecture

```mermaid
flowchart LR
    Browser["React + Vite PWA (:5173 / :4173)"] -->|/api proxy| SAM["AWS SAM Local HTTP API (:3000)"]
    SAM --> Auth["authFn"]
    SAM --> Donations["donationsFn"]
    SAM --> Claims["claimsFn"]
    SAM --> Stats["statsNotifFn"]
    ExpireCmd["npm run expire (sam local invoke)"] --> Expiry["expiryFn"]
    Auth & Donations & Claims & Stats & Expiry -->|http://host.docker.internal:8000| DDB["DynamoDB Local (:8000)<br/>winterwaste-dynamodb"]
    Scripts["Host scripts (create-table / seed / smoke / export)"] -->|http://localhost:8000| DDB
```

---

## What runs locally vs what the template would deploy

| Component | Runs locally right now | Defined in `template.yaml` for future AWS deployment |
|---|---|---|
| Compute / API | 5 TypeScript `nodejs20.x` Lambda handlers bundled with `esbuild` and executed in Docker by `sam local start-api` (`--port 3000`) | `AWS::Serverless::HttpApi` + 5 `AWS::Serverless::Function` resources with least-privilege IAM |
| Database | `amazon/dynamodb-local` Docker container (`winterwaste-dynamodb`) on port `8000` (`-inMemory` default, or `-Persist` volume) | On-demand `AWS::DynamoDB::Table` (`PAY_PER_REQUEST`) with `GSI1`, `GSI2`, and `ttl` enabled |
| Scheduled Expiry | Lazy expiry on every read + manual `npm run expire` (`sam local invoke ExpiryFunction`) | EventBridge `Schedule` rule (`rate(5 minutes)`) triggering `ExpiryFunction` |
| Auth & Invite | `LocalJwtProvider` (`node:crypto` `scrypt` + HS256 JWT, 8h expiry) + optional `PILOT_INVITE_CODE` | Not Cognito yet — see [docs/aws-migration.md](docs/aws-migration.md) |
| Rate Limiting | DynamoDB TTL buckets (`30` writes/min per user, `10` signups/hr per IP) | Same DynamoDB TTL buckets (plus optional WAF/API throttling) |
| Food Images | Client compresses JPEG to ≤150 KB and stores in `DONATION#<id>/IMAGE` behind `StorageAdapter` | Not S3 yet — see [docs/aws-migration.md](docs/aws-migration.md) |
| Notifications | Key-based DynamoDB items (`NOTIF#<userId>`) rendered in EN/HI | Not SNS/SES yet — see [docs/aws-migration.md](docs/aws-migration.md) |
| Winter Guide | Deterministic rule-based guided assistant (journey state + 25-entry EN/HI FAQ, zero network/LLM) | Could optionally add Amazon Bedrock later — see [docs/aws-migration.md](docs/aws-migration.md) |
| PWA & Fonts | `vite-plugin-pwa` static asset precaching + bundled `@fontsource` (Inter, Fraunces, Noto Sans Devanagari); `/api` never cached | Same static assets hosted on CloudFront/S3 or Amplify |

---

## Quick Start (Windows 11 + PowerShell)

**Prerequisites:** Node.js, Git, Docker Desktop, AWS SAM CLI (`1.175+`).

### One-command backend startup
Terminal 1:
```powershell
cd c:\Users\hp\source\WinterWaste
.\scripts\start-local.ps1
```
Optional switches:
- `-Persist` — stores DynamoDB Local data in Docker volume `winterwaste-ddb-data` so it survives restarts.
- `-Pilot` — builds the production PWA and launches `vite preview --host --port 4173` (proxying `/api` to `:3000`). See [docs/pilot-guide.md](docs/pilot-guide.md).

Terminal 2 (dev frontend, when not using `-Pilot`):
```powershell
cd c:\Users\hp\source\WinterWaste\frontend
npm run dev
```
Open **http://localhost:5173** (Vite proxies `/api` → `http://127.0.0.1:3000`).

### Useful commands
```powershell
npm run typecheck     # TypeScript check (backend + scripts)
npm test              # Vitest unit tests (43 tests across 10 suites)
npm run i18n:check    # Verify en.json and hi.json have identical keys
npm run smoke         # End-to-end API smoke test against running SAM Local API
npm run expire        # Invoke ExpiryFunction locally via sam local invoke
npm run export-pilot  # Export feedback + impact stats to pilot-export/ (CSV + JSON)
npm run sam:validate  # Validate template.yaml (--region ap-south-1)
npm run create-table  # Create WinterWasteTable + GSI1 + GSI2 in DynamoDB Local
npm run seed          # Seed demo accounts, donations, and sample completed history
```

---

## Pilot Results

- **Number of testers:** *(to be filled after pilot)*
- **Roles tested:** *(to be filled after pilot)*
- **Top findings:**
  - *(to be filled after pilot)*
- **Changes made:**
  - *(to be filled after pilot)*

---

## Documentation
- [docs/database-schema.md](docs/database-schema.md) — Single-table DynamoDB design, `IMAGE`, `FEEDBACK`, rate-limit & lock fields
- [docs/api.md](docs/api.md) — Endpoints, roles, pagination, handoff code, and HTTP error codes
- [docs/aws-migration.md](docs/aws-migration.md) — Cognito, S3 presigned POST, SNS, Bedrock migration notes
- [docs/pilot-guide.md](docs/pilot-guide.md) — Pilot mode, Cloudflare tunnel, safety checklist, EN/HI tester cards
- [docs/demo-script.md](docs/demo-script.md) — 3-minute hackathon walkthrough
- [docs/qa-report.md](docs/qa-report.md) — Adversarial QA findings and verification results
- [docs/demo-accounts.md](docs/demo-accounts.md) — Generated local demo credentials (after running `npm run seed`)
