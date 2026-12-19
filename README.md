# WinterWaste

Rescue surplus food from winter weddings, hotel buffets, Christmas/New Year parties, restaurants, and home kitchens — and get it to NGOs and night shelters while hot food is still safe and people are coldest.

Built for the Winter Hacks hackathon using **real AWS Lambda handlers executed locally by AWS SAM CLI** against **DynamoDB Local** in Docker. **Local-only**: no AWS cloud credentials, no `sam deploy`, no live cloud resources.

---

## Architecture

```mermaid
flowchart LR
    Browser["React + Vite (:5173)"] -->|/api proxy| SAM["AWS SAM Local HTTP API (:3000)"]
    SAM --> Auth["authFn"]
    SAM --> Donations["donationsFn"]
    SAM --> Claims["claimsFn"]
    SAM --> Stats["statsNotifFn"]
    ExpireCmd["npm run expire (sam local invoke)"] --> Expiry["expiryFn"]
    Auth & Donations & Claims & Stats & Expiry -->|http://host.docker.internal:8000| DDB["DynamoDB Local (:8000)<br/>winterwaste-dynamodb"]
    Scripts["Host scripts (create-table / seed / smoke)"] -->|http://localhost:8000| DDB
```

---

## What runs locally vs what the template would deploy

| Component | Runs locally right now | Defined in `template.yaml` for future AWS deployment |
|---|---|---|
| Compute / API | 5 TypeScript `nodejs20.x` Lambda handlers bundled with `esbuild` and executed in Docker by `sam local start-api` (`--port 3000`) | `AWS::Serverless::HttpApi` + 5 `AWS::Serverless::Function` resources with least-privilege IAM |
| Database | `amazon/dynamodb-local` Docker container (`winterwaste-dynamodb`) on port `8000` (`-inMemory`) | On-demand `AWS::DynamoDB::Table` (`PAY_PER_REQUEST`) with `GSI1` and `GSI2` |
| Scheduled Expiry | Lazy expiry on every read + manual `npm run expire` (`sam local invoke ExpiryFunction`) | EventBridge `Schedule` rule (`rate(5 minutes)`) triggering `ExpiryFunction` |
| Auth | `LocalJwtProvider` (`node:crypto` `scrypt` + HS256 JWT, 8h expiry, secret from `env.json`) | Not Cognito yet — see [docs/aws-migration.md](docs/aws-migration.md) |
| Food Images | Client compresses JPEG to ≤150 KB and stores as a data URL behind `StorageAdapter` in DynamoDB | Not S3 yet — see [docs/aws-migration.md](docs/aws-migration.md) |
| Notifications | In-app DynamoDB items (`NOTIF#<userId>`) + bell unread badge | Not SNS/SES yet — see [docs/aws-migration.md](docs/aws-migration.md) |
| Locations | Seeded Kanpur & Lucknow locality list (no Google Maps API) | Same deterministic locality list (or Amazon Location Service later) |

---

## Quick Start (Windows 11 + PowerShell)

**Prerequisites:** Node.js, Git, Docker Desktop, AWS SAM CLI (`1.175+`).

### One-command backend startup
Terminal 1:
```powershell
cd c:\Users\hp\source\WinterWaste
.\scripts\start-local.ps1
```
This starts/creates `winterwaste-dynamodb`, creates `env.json` from `env.example.json` if missing, creates `WinterWasteTable` (idempotent), seeds demo accounts/donations (writing [docs/demo-accounts.md](docs/demo-accounts.md)), runs `sam build`, and starts `sam local start-api --env-vars env.json --warm-containers EAGER --port 3000`.

> If Docker memory is tight, replace `--warm-containers EAGER` with `--warm-containers LAZY`.

Terminal 2 (frontend):
```powershell
cd c:\Users\hp\source\WinterWaste\frontend
npm run dev
```
Open **http://localhost:5173** (Vite proxies `/api` → `http://127.0.0.1:3000`).

### Useful commands
```powershell
npm run typecheck     # TypeScript check (backend + scripts)
npm test              # Vitest unit tests (claim race, state machine, urgency, matching, safety)
npm run smoke         # End-to-end API smoke test against running SAM Local API
npm run expire        # Invoke ExpiryFunction locally via sam local invoke
npm run sam:validate  # Validate template.yaml (--region ap-south-1)
npm run create-table  # Create WinterWasteTable + GSI1 + GSI2 in DynamoDB Local
npm run seed          # Seed demo accounts, donations, and sample completed history
```

---

## Documentation
- [docs/database-schema.md](docs/database-schema.md) — Single-table DynamoDB design & access patterns
- [docs/api.md](docs/api.md) — Endpoints, roles, payloads, and HTTP error codes
- [docs/aws-migration.md](docs/aws-migration.md) — Cognito, S3 presigned POST, SNS, and deployment checklist
- [docs/demo-script.md](docs/demo-script.md) — 3-minute hackathon walkthrough
- [docs/demo-accounts.md](docs/demo-accounts.md) — Generated local demo credentials (after running `npm run seed`)
