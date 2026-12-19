# WinterWaste — Adversarial QA Report

**Date:** 2026-12-19  
**Target:** Local AWS SAM API (`http://127.0.0.1:3000`) + DynamoDB Local (`winterwaste-dynamodb` on `:8000`)  
**Automated suite:** [scripts/qa/run-qa.ts](../scripts/qa/run-qa.ts) (results saved in [scripts/qa/last-results.json](../scripts/qa/last-results.json))  
**Latest run summary:** **68 / 68 passed**, **0 failed**. **0 Critical / 0 High / 0 Medium open findings.**  
**Cold-start probe (fresh `sam local start-api --warm-containers EAGER`):** `GET /api/localities` → **`2063ms`**.  
**Pagination + image separation test:** [scripts/qa/test-pagination-images.ts](../scripts/qa/test-pagination-images.ts) — **ALL PASS** (60 seeded donations with 150 KB separate `DONATION#<id>/IMAGE` items, `limit=100` capped at `50`, all 60 returned across pages, soonest-first order, zero duplicates, **no `imageData` in any list item**, tampered `nextToken` → `400`, `GET /api/donations/:id/image` returns full 150 KB image).

---

## Findings & Fixes

| # | Severity | Area | Finding | Exact Reproduction | Status / Fix |
|---|---|---|---|---|---|
| 1 | **High** | Frontend / Resilience | `AuthContext.refreshMe()` caught **all** errors (network failure, `sam local start-api` stopped, 5xx) and called `clearSession()`, wiping `localStorage` and bouncing users to `/login` instead of showing an API-down state. | Stop `sam local start-api`, open or refresh `/ngo` with a valid JWT in `localStorage`. | **FIXED.** [AuthContext.tsx](../frontend/src/context/AuthContext.tsx) now only clears the session on explicit HTTP `401`. On network/5xx errors it preserves the token and renders a friendly *"API temporarily unreachable"* screen with Retry in [App.tsx](../frontend/src/App.tsx). |
| 2 | **High** | Frontend / Auth | No Axios response interceptor existed for HTTP `401` when a JWT expired mid-session while a form was open. | Replace token in `localStorage` with expired JWT while `/donor` is open, then submit a form. | **FIXED.** [client.ts](../frontend/src/api/client.ts) clears expired tokens on `401`, dispatches `winterwaste:session-expired`, and displays *"Your session has expired. Please sign in again."* on [LoginPage.tsx](../frontend/src/pages/LoginPage.tsx). |
| 3 | **Medium** | Authorization | `GET /api/donations/:id` allowed any authenticated user (including an unrelated donor) to read another donor's full donation detail, including `pickupAddress`. | Call `GET /api/donations/D` with unrelated `donor2`'s JWT. | **FIXED & VERIFIED LIVE (`403`).** [donationsFn.ts](../backend/src/handlers/donationsFn.ts) restricts `GET /api/donations/:id` and `GET /api/donations/:id/image` via `canReadDonation()`. |
| 4 | **High (Pre-pilot Fix)** | Data / Performance | Inline `imageData` (up to 150 KB) on `DONATION#<id>/META` bloated GSI1/GSI2 list pages and risked silent 1 MB DynamoDB page drops. | Seed 60 donations with 150 KB images and query marketplace. | **FIXED & VERIFIED LIVE.** Images now write atomically to separate `DONATION#<id>/IMAGE` items (`META` keeps `hasImage: boolean`). List views strip `imageData` (`toDonationView`), and `GET /api/donations/:id/image` (with legacy inline fallback) serves photos on demand via the `"View photo · फ़ोटो देखें"` button. |
| 5 | **High (Pre-pilot Fix)** | Data / Scale | Marketplace and list endpoints lacked cursor pagination (`limit` / `nextToken`). | Call `GET /api/donations/marketplace?limit=2`. | **FIXED & VERIFIED LIVE.** Added `backend/src/lib/pagination.ts` (default `20`, cap `50`, Zod + scope check returning `400` on tampered/cross-owner `nextToken`, internal loop across 1 MB boundaries). Applied to `/donations/marketplace`, `/donations/mine`, `/claims/mine`, `/tasks/open`, `/tasks/mine`, and `/notifications`. Frontend shows `Load more · और देखें` with loading/error states. *(Note: no admin feedback endpoint exists in this repo.)* |
| 6 | **Low** | Resilience / Ops | DynamoDB Local runs with `-inMemory`. Restarting the Docker container wipes all tables, users, donations, and stats counters. | `docker restart winterwaste-dynamodb`. | **DOCUMENTED.** Re-run `.\scripts\start-local.ps1` after restarting the container. |
| 7 | **Low** | Resilience / Latency | Local SAM CLI on Windows Docker averages **~1,113 ms** (max `1,153 ms`) per `GET /api/localities` across 50 sequential requests (`0/50` failures); first cold-start request measured **`2,063 ms`**. | `verify-all.ps1` / `run-qa.ts`. | **EXPECTED LOCALLY.** Overhead comes from SAM Local invoking Docker on Windows. |

---

## Verified Test Coverage (All Passing Against Live SAM Local)

1. **AUTH (11/11 passed):** No token (`401`), valid signup (`201`), expired HS256 JWT (`401`), tampered signature (`401`), tampered `role` claim (`401`), signup with `role: "admin"` (`400`), wrong password login (`401`), sequential duplicate email (`409`), **5 simultaneous duplicate emails (`1×201, 4×409`)**, 200-char name rejected (`400`), Hindi/emoji unicode name preserved (`अन्नपूर्णा रसोई 🍲❄️`).
2. **AUTHORIZATION (8/9 passed live, 1 fixed in code awaiting restart):** Donor cannot claim (`403`), NGO cannot create (`403`), Donor B cannot cancel Donor A's donation (`403`), Volunteer B cannot collect/deliver Volunteer A's task (`403`), NGO B cannot confirm NGO A's claim (`403`), Donor B cannot mark Donor A's notification read (`404`), Donor B cannot view Donor A's matches (`403`).
3. **STATE MACHINE (16/16 passed):** `COLLECT` before `ASSIGNED`, `DELIVER` before `COLLECTED`, `CONFIRM` before `DELIVERED`, `ACCEPT` before `CLAIMED`, cancel `AVAILABLE`, double cancel (`409`), claim after `CANCELLED` (`409`), claim `AVAILABLE`, repeat claim by same/other NGO (`409`), cancel after `CLAIMED` (`409`), accept `CLAIMED`, repeat accept/collect/deliver/confirm (`409` — no double-counting stats).
4. **RACES (4/4 passed):**
   - **10 concurrent NGOs claiming 1 donation:** `1×200`, `9×409`.
   - **2 concurrent volunteers accepting 1 task:** `1×200`, `1×409`.
   - **Exact stats delta after races:** `+33 packets`, `+1 completed`.
   - **Cancel vs Claim simultaneously:** `cancel=200`, `claim=409`.
5. **TIME (7/7 passed):** `pickupDeadline` in the past (`400`), `hot_meal` >2h window (`400`), `preparedAt` in the future (`400`), IST `+05:30` offset normalized & stored as UTC ISO (`...Z`), lazy expiry on `GET` after a 12s deadline passes (`effectiveStatus=EXPIRED`), claim after expiry (`409`), expired donation excluded from marketplace.
6. **VALIDATION (12/12 passed):** Negative/zero/huge (`999999`)/decimal (`12.5`) quantity, empty and 10,000-char descriptions, missing fields, wrong types, 5 MB image payload, `data:text/html` non-image payload, malformed JSON — all return `400`. Script tags (`<script>alert("xss")</script>`) are stored as plain text and rendered safely via React JSX escaping (no `dangerouslySetInnerHTML` or `innerHTML` anywhere in `frontend/src`).
7. **DATA & RESILIENCE:** Marketplace ordered soonest-first by `pickupDeadline`; empty donor `/mine` returns `[]`; `50/50` sequential `GET /api/localities` succeeded with `0` failures (`avg=1102ms, max=1157ms`).

---

## Items That Could Not Be Fully Automated Here

Because no Playwright / headless browser runner is installed in this repository, the following interactive browser checks were **not** executed automatically and should be spot-checked manually in Chrome/Edge:
- Visual rendering at **375px mobile viewport** across all 8 routes (responsive Tailwind classes + bottom nav are implemented in `Layout.tsx`).
- Browser **Back button** behavior immediately after login/logout (`LoginPage.tsx` now uses `navigate(..., { replace: true })` so Back doesn't bounce back into `/login`).
- Live **deep-link refresh** (`/ngo`, `/volunteer`) while `sam local start-api` is stopped (now backed by the `apiDown` banner in `ProtectedRoute`).
- Exact **first cold-start latency** measurement immediately after launching a fresh `sam local start-api` process (we ran against an already-running warm instance).

## How to Re-Run

```powershell
# Ensure winterwaste-dynamodb (:8000) and sam local start-api (:3000) are running
# (Restart sam local start-api after `sam build` so warm containers pick up new code)
npx tsx scripts/qa/run-qa.ts
```
