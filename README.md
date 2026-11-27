# Per Diem

Record multi-city trips, compute each day's allowance from effective-dated city rate cards (minus provided meals and long-stay step-downs), and reconcile claims against trip budgets with receipt checks for lodging.

![Per Diem Screenshot](apps/per-diem/docs/screenshot.png)


## This repository

```text
apps/per-diem/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

When staff travel across multiple cities for year-end summits or extended project stays, daily allowances vary by city and currency, first and last days are prorated to 75%, provided hotel meals must be deducted while preserving incidentals, stays beyond 30 consecutive nights drop to a 75% lodging cap, and finance chases missing hotel receipts months later. Per Diem automates these travel-allowance rules aligned with common corporate and public-sector per-diem frameworks (75% first/last-day proration, 20%/25%/45%/10% meal-and-incidental splits, and receipt-gated lodging payouts).

## What it looks like

The home centrepiece is an open double-page passport (SVG with cotton paper tone, stitched spine, and guilloche security watermark). Every travel day is an ink entry stamp whose border shape encodes the city (round for Zurich, square for London, octagon for Toronto), with the city code curved around the rim and date + USD allowance in the centre. An inner ring fills clockwise as the day's allowance is used; over-cap days carry a second crooked impression; missing-receipt days appear as dotted-line stamps awaiting signature.

- **Lenses (`1`–`5`):** Meals/lodging, Meals, Over/under, City, Receipts.
- **View as (`V`):** Traveller, Approver.
- **Tools:** **Passport** (`/`), **Stamp** (`/stamp`), **Customs** (`/customs`), **Rate card** (`/rates`), **Itinerary** (`/itinerary`), **Expense claim** (`/claim`), **About** (`/about`).
- **Fallbacks:** Accessible **List** toggle (`L`) displaying the exact same daily allowances and claims, reduced-motion support, and `?` shortcut sheet.

## Prerequisites

- Microsoft Fabric Apps workload enabled in a workspace on a capacity
- Edit permission on the workspace
- Node.js 20+ (Node 24 recommended)
- Approvers assigned admin privileges to publish city rate cards and approve trips

## Run locally

```bash
# From the repository root
npm install

# Demo mode (in-memory seeded store + persona switcher on port 5289)
npm run dev --workspace=@x10/per-diem

# Fabric local dev mode
npm run dev:fabric --workspace=@x10/per-diem
```

## Deploy

```bash
cd apps/per-diem
npx rayfin up --workspace-id <your-workspace-id>
```

## Seed

```bash
npm run seed:fabric --workspace=@x10/per-diem -- --admin-email you@org.com
```

Sign in with the seeded admin email to act as Approver, or assign `isAdmin: true` on a `Person` row.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `Rate` | Effective-dated city meal rate, lodging cap, and FX rate | Read: authenticated · Create/Update: `claims.sub.eq(item.createdBySub)` |
| `Trip` | Travel itinerary header, budget, and approval status | Read: authenticated · Create/Update: `claims.sub.eq(item.travelerSub)` |
| `TripDay` | Single travel day with provided meals and consecutive nights | Read: authenticated · Create/Update/Delete: `claims.sub.eq(item.travelerSub)` |
| `Claim` | Expense claim attached to a travel day with optional receipt ref | Read: authenticated · Create/Update/Delete: `claims.sub.eq(item.travelerSub)` |

**Domain rules (`src/domain/rules.ts`):**
1. **Meal allowance:** `mealsRate × fraction` (`0.75` first/last day, `1.0` full days); provided meals deduct `breakfast 20%`, `lunch 25%`, `dinner 45%`; `incidentals 10%` always remain.
2. **Lodging cap & receipts:** Reimbursed up to `lodgingCap`; `consecutiveNights > 30` multiplies cap by `LONG_STAY_FACTOR = 0.75`; lodging claims without `receiptRef` are flagged and not payable.
3. **Effective-dated FX:** Uses latest rate row for that city where `effectiveFrom ≤ day` and converts at `fxToBase`.
4. **No double-dipping:** `meals-actual` claims on a per-diem day are rejected.
5. **Budget variance:** Compares projected trip total against `budget` and reports `daysToCut` when over budget.

## Known limits

- Rayfin row policies cannot express owner-or-approver read filtering; `Trip` read is `authenticated` and the UI scopes Traveller views (`filterSummariesForViewer`).
- Separation-of-duties (`approverSub !== travelerSub`) and admin-only rate publishing are enforced in `src/domain/ledger.ts`.
- Per Diem supports internal expense policy calculation and is not tax or legal advice.

## Later

- OCR receipt attachment upload via Rayfin Storage (`@blob`).
- Automated daily FX rate sync from treasury feeds.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 6.7 – Per Diem

**Blurb:** Multi-city travel expenses shouldn't turn into a March receipt hunt. Per Diem turns every travel day into an ink entry stamp on an open passport — round for Zurich, square for London, octagon for Toronto — automatically prorating first and last days to 75%, deducting provided meals, stepping down lodging caps after night 30, blocking meal double-dipping, and flagging missing hotel receipts before finance exports the claim — built on Microsoft Fabric Apps for AI at Work.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
