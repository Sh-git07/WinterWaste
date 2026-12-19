# Local Demo Accounts (Seeded)

> **LOCAL ONLY** — These accounts are seeded into your local `winterwaste-dynamodb` container by `scripts/seed.ts`. Do not reuse these passwords on any public deployment.

Shared password for all demo accounts: `PickYourOwnPassword123`

| Role | Name | Email | Locality | Notes |
|---|---|---|---|---|
| `admin` | WinterWaste Impact Viewer | `admin@winterwaste.local` | Civil Lines, Kanpur | Read-only impact viewer |
| `donor` | Royal Heritage Banquet | `donor.royal@winterwaste.local` | Civil Lines, Kanpur | — |
| `donor` | Gomti Grand Hotel | `donor.gomti@winterwaste.local` | Gomti Nagar, Lucknow | — |
| `ngo` | Aashray Rain Basera (Night Shelter) | `ngo.aashray@winterwaste.local` | Naveen Market, Kanpur | Night Shelter (+10 pt hot-meal boost), cap 220/day |
| `ngo` | Kanpur Seva Rasoi | `ngo.seva@winterwaste.local` | Swaroop Nagar, Kanpur | NGO, cap 150/day |
| `ngo` | Hazratganj Warmth Trust | `ngo.hazratganj@winterwaste.local` | Hazratganj, Lucknow | NGO, cap 180/day |
| `volunteer` | Aarav Verma | `vol.aarav@winterwaste.local` | Kakadeo, Kanpur | — |
| `volunteer` | Meera Shukla | `vol.meera@winterwaste.local` | Kidwai Nagar, Kanpur | — |
| `volunteer` | Kabir Khan | `vol.kabir@winterwaste.local` | Aliganj, Lucknow | — |

Run `npm run seed` again after restarting the in-memory DynamoDB Local container.
