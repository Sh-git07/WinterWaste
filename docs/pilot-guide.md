# WinterWaste — Local Pilot Guide

This guide explains how to run WinterWaste safely for a small supervised pilot with real testers over a temporary Cloudflare Tunnel.

---

## 1. Safety Checklist (Do Before Sharing Any URL)

1. **Change `DEMO_PASSWORD`** in `env.json` (and set `$env:DEMO_PASSWORD = "..."` before running `npm run seed` or `start-local.ps1`) so seeded demo accounts do not use the default judging password.
2. **Set `PILOT_INVITE_CODE`** in `env.json` (e.g. `"WINTER-PILOT-2026"`) so random visitors cannot register open accounts.
3. **Tell testers to use fake/approximate pickup addresses** (e.g. *"Near Gate 2, Civil Lines"*) — never home addresses or personal phone numbers.
4. **Stop the Cloudflare tunnel immediately** (`Ctrl+C`) as soon as the pilot session ends, and run `npm run export-pilot` to save feedback and counters to `pilot-export/`.

---

## 2. Start in Pilot Mode (PowerShell)

```powershell
cd c:\Users\hp\source\WinterWaste

# Persistent DynamoDB volume (-Persist) + production Vite preview on :4173 (-Pilot)
.\scripts\start-local.ps1 -Persist -Pilot
```

- `-Persist` uses Docker volume `winterwaste-ddb-data` with `-dbPath /home/dynamodblocal/data` so data survives container restarts.
- `-Pilot` builds the production PWA bundle (`dist/`) and starts `vite preview --host --port 4173` (which proxies `/api/*` to SAM Local on `127.0.0.1:3000`).

### Expose via Cloudflare Tunnel (second terminal)
```powershell
cloudflared tunnel --url http://localhost:4173
```
Share the generated `https://*.trycloudflare.com` URL and your `PILOT_INVITE_CODE` with testers.

### Export Pilot Data Afterwards
```powershell
npm run export-pilot
```
Writes `pilot-export/pilot-export.json` and `pilot-export/feedback.csv` (gitignored).

---

## 3. Consent Note (Share With Testers)

> **Prototype Consent Note:** WinterWaste is a local hackathon prototype. Please use test names and approximate public landmarks only. Your actions (test donations, claims, deliveries) and any feedback ratings/comments you submit are stored locally during this pilot so we can improve usability and safety flows.

---

## 4. Tester Task Cards (EN + HI)

### Card 1 — Donor / डोनर
- **EN:**
  1. Register as **Donor** (use invite code if prompted) and pick a Kanpur/Lucknow locality.
  2. Try posting a `hot_meal` with a 4-hour deadline (confirm it rejects) → then post a valid 90-minute listing.
  3. Click **Best NGO matches** and check the **Winter Guide** next step.
  4. Once a volunteer accepts, read your **4-digit Pickup Code** and share it with the volunteer.
- **HI:**
  1. **डोनर** के रूप में रजिस्टर करें (माँगे जाने पर इनवाइट कोड डालें) और अपना इलाका चुनें।
  2. 4 घंटे की समय-सीमा के साथ `गरम खाना` पोस्ट करने की कोशिश करें (रद्द होना चाहिए), फिर 90 मिनट का सही डोनेशन पोस्ट करें।
  3. **सबसे बेहतर NGO सुझाव** और **विंटर गाइड** का अगला कदम देखें।
  4. वॉलंटियर तय होने पर अपना **4-अंकों का पिकअप कोड** वॉलंटियर को बताएँ।

### Card 2 — NGO / रैन बसेरा
- **EN:**
  1. Register as **NGO / Shelter** (toggle Night Shelter if applicable) and open **Marketplace**.
  2. Filter by **Hot Meal**, check the urgency countdown and match score, and tap **Claim donation**.
  3. Open **My Claims** to watch the delivery timeline, and tap **Confirm receipt** once delivered.
- **HI:**
  1. **NGO / रैन बसेरा** के रूप में रजिस्टर करें और **मार्केटप्लेस** खोलें।
  2. **गरम खाना** फ़िल्टर करें, समय काउंटडाउन व मैच स्कोर देखें, और **खाना क्लेम करें** दबाएँ।
  3. **मेरे क्लेम** में डिलीवरी की स्थिति देखें और खाना मिलने पर **प्राप्ति की पुष्टि करें** दबाएँ।

### Card 3 — Volunteer / वॉलंटियर
- **EN:**
  1. Register as **Volunteer** and open **Open Pickups**.
  2. Tap **Accept pickup**, switch to **My Tasks**, and enter a wrong 4-digit code once to see remaining attempts.
  3. Enter the donor's real 4-digit code to mark **Collected**, then tap **Mark delivered**.
- **HI:**
  1. **वॉलंटियर** के रूप में रजिस्टर करें और **खुले पिकअप** खोलें।
  2. **पिकअप स्वीकार करें** दबाएँ, **मेरे कार्य** में जाएँ, और डोनर का **4-अंकों का कोड** डालकर **खाना उठाया** दर्ज करें।
  3. NGO तक पहुँचाकर **पहुँचा दिया गया** दबाएँ।

---

## 5. 6-Question Feedback Form Template

1. Which role did you test? (`Donor` / `NGO` / `Volunteer`)
2. Which language did you use? (`English` / `हिन्दी` / `Both`)
3. Were you able to complete your main task without getting stuck? (`Yes` / `Partially` / `No`)
4. What was the most confusing or slowest part of the flow?
5. Did the 4-digit pickup code and food-safety countdown feel clear and helpful?
6. Any bugs, broken Hindi phrasing, or mobile layout issues on your phone?
