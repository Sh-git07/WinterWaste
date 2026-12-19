# 3-Minute Demo Script (Hackathon Walkthrough)

## Setup before presenting
1. Terminal 1: `.\scripts\start-local.ps1` (starts DynamoDB Local, creates table, seeds demo data, builds Lambdas, starts SAM Local on `:3000`).
2. Terminal 2: `cd frontend; npm run dev` (starts Vite on `:5173`).
3. Open [docs/demo-accounts.md](demo-accounts.md) to copy seeded emails (shared password: `WinterDemo#2026`).

## Walkthrough (3 minutes)

1. **0:00 – Landing page & Language Toggle (`/`)**
   - Toggle `EN | हिन्दी` in the header to show natural Hindi + bundled `Noto Sans Devanagari` fonts, honest live counters (`STATS#GLOBAL`), and the 2-hour hot-meal safety window.
   - Open the **Winter Guide** floating assistant (rule-based) to show the role-aware next step.
2. **0:30 – Donor creates a hot meal (`/donor`, sign in as `donor.royal@winterwaste.local`)**
   - Try setting a 4-hour deadline for a `hot_meal` → backend rejects it (`400`) with the deterministic 2h safety-window error.
   - Submit a valid 90-minute `hot_meal` (e.g., 40 packets dal makhani & roti, `hot_box`, allergen `dairy`, optional photo auto-compressed to ≤150 KB into `DONATION#<id>/IMAGE`).
   - Click **Best NGO matches** → show **Aashray Rain Basera (Night Shelter)** ranked #1 with `+night shelter priority for hot meal`.
3. **1:15 – NGO claims atomically (`/ngo`, sign in as `ngo.aashray@winterwaste.local`)**
   - Filter by `Hot Meals` — show soonest-first ordering, live countdown badge, match score, and food-safety guidance disclaimer.
   - Click **Claim donation** (`TransactWriteItems` guarantees one winner; `npm run smoke` verifies concurrent `200`/`409`).
4. **1:50 – Volunteer pickup with 4-digit handoff code (`/volunteer` ↔ `/donor`)**
   - Volunteer (`vol.aarav@winterwaste.local`) accepts pickup under **Open Pickups**.
   - Donor sees the large **4-digit Pickup Code** card; volunteer/NGO never receive it in API responses.
   - Volunteer enters the 4-digit code to mark **Collected** (3 wrong tries lock for 5 min), then marks **Delivered**.
5. **2:20 – NGO confirms, Notifications & Impact (`/ngo` → `/impact`)**
   - NGO confirms receipt under **My Claims**; show bilingual notifications (`/notifications`) and `/impact` atomic counter increment.
6. **2:45 – Wrap up (terminal & Feedback)**
   - Mention PWA installability + offline banner, **Give feedback** modal (`/admin/feedback` for admin + `npm run export-pilot`), and `npm run expire` via `sam local invoke`.
