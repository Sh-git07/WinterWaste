# Restore Screenshots in README.md

Once `01-landing.png`, `02-donor.png`, `03-ngo-marketplace.png`, and `05-volunteer-handoff.png` exist in `docs/screenshots/`, restore these blocks in `README.md`:

## 1. Hero & 3-Screenshot Row (after the links row `---`)

```markdown
![WinterWaste Landing Page](docs/screenshots/01-landing.png)

| Donor Dashboard & Handoff Code | NGO Marketplace & Urgency | Volunteer Delivery & Code Entry |
| :---: | :---: | :---: |
| ![Donor](docs/screenshots/02-donor.png) | ![NGO Marketplace](docs/screenshots/03-ngo-marketplace.png) | ![Volunteer](docs/screenshots/05-volunteer-handoff.png) |

---
```

## 2. Key Features Screenshot Links

```markdown
- **4-digit Pickup Handoff Code:** Generated with `node:crypto.randomInt` on volunteer assignment and returned **only** to the owning donor (`sanitizeDeliveryForRole`). Volunteers get 3 attempts before a 5-minute conditional `lockedUntil` lock (`423`). See [Donor screenshot](docs/screenshots/02-donor.png) and [Volunteer screenshot](docs/screenshots/05-volunteer-handoff.png).
- **Race-free Atomic Claims:** `TransactWriteItems` ensures two NGOs claiming simultaneously yield one `200` and one `409`. See [NGO Marketplace screenshot](docs/screenshots/03-ngo-marketplace.png).
```
