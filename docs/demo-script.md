# 3-Minute Demo Script (Hackathon Walkthrough)

## Setup before presenting
1. Terminal 1: `.\scripts\start-local.ps1` (starts DynamoDB Local, creates table, seeds demo data, builds Lambdas, starts SAM Local on `:3000`).
2. Terminal 2: `cd frontend; npm run dev` (starts Vite on `:5173`).
3. Open [docs/demo-accounts.md](demo-accounts.md) to copy seeded emails (shared password: `WinterDemo#2026`).

## Walkthrough (3 minutes)

1. **0:00 – Landing page (`/`)**
   - Point out the winter/festive theme (weddings, hotel buffets, Christmas/New Year surplus → night shelters), honest live counters from `STATS#GLOBAL` (`includes sample data`), and the 2-hour hot-meal safety window.
2. **0:30 – Donor creates a hot meal (`/donor`, sign in as `donor.royal@winterwaste.local`)**
   - Try setting a 4-hour deadline for a `hot_meal` → backend rejects it (`400`) with the deterministic 2h safety-window error.
   - Submit a valid 90-minute `hot_meal` (e.g., 40 packets dal makhani & roti, `hot_box`, allergen `dairy`, optional photo auto-compressed to ≤150 KB).
   - Click **Best NGO matches** → show **Aashray Rain Basera (Night Shelter)** ranked #1 with `+night shelter priority for hot meal` and plain-language `why`.
3. **1:15 – NGO claims atomically (`/ngo`, sign in as `ngo.aashray@winterwaste.local`)**
   - Filter by `Hot Meals` — show soonest-first ordering, live countdown badge, match score, and food-safety guidance disclaimer.
   - Click **Claim donation** (behind the scenes: DynamoDB `TransactWriteItems` guards `status = AVAILABLE AND pickupDeadline > now`; mention that `npm run smoke` verifies two concurrent NGOs yield `200` and `409`).
4. **1:50 – Volunteer delivers (`/volunteer`, sign in as `vol.aarav@winterwaste.local`)**
   - Accept pickup under **Open Pickups**.
   - Under **My Tasks**, note that food details are read-only; click **Mark collected**, then **Mark delivered**, showing the live `DeliveryTimeline`.
5. **2:20 – NGO confirms & Impact updates (`/ngo` → `/impact`)**
   - Back as NGO under **My Claims**, click **Confirm receipt**.
   - Open `/notifications` (bell badge) to show DynamoDB-backed in-app alerts.
   - Open `/impact` to show atomic counter increment (+40 packets, +1 completed) with zero table scans.
6. **2:45 – Wrap up (terminal)**
   - Briefly show `npm run expire` invoking `ExpiryFunction` via `sam local invoke` and mention `docs/aws-migration.md` for honest Cognito/S3/SNS cloud swap paths.
