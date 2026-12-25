# ☁️ CloudWise

**Your intelligent cloud service and cost advisor** — built for the
**ABES Cloud Hackathon 2026, Problem 2**.

CloudWise helps users analyze workloads, compare cloud service models
(IaaS / PaaS / SaaS / on-premise) using the official ABES rate card, and
simulate elastic auto-scaling — so they can pick the right service and
keep costs under control.

> **Current status: Phase 3 — Cost comparison & elasticity simulator complete.**
> Phase 1 delivered the app shell, theme, central configuration, database
> wiring and health endpoint. Phase 2 added the workload analysis form, the
> deterministic recommendation engine and the mandatory *How We Decide* page.
> Phase 3 adds the five-option monthly cost comparison and the interactive
> 24-hour elasticity simulator. Saved scenarios (database persistence) are the
> remaining Phase 4 work.

---

## 1. Project Overview

| Item | Detail |
| --- | --- |
| App name | CloudWise |
| Event | ABES Cloud Hackathon 2026 |
| Problem | Problem 2 — Cloud service & cost advisor |
| Phase | 1 of 5 (foundation) |
| Repository | Public GitHub repo (to be created) |

Phase 1 delivers:

- A Next.js (App Router) application with a professional SaaS dashboard UI.
- A **single source of truth** for all official ABES parameters
  (`src/config/cloudConfig.js`) — every future calculation imports from here.
- Neon PostgreSQL + Prisma ORM wired up (no tables yet — by design).
- A public health endpoint: `GET /api/health`.

---

## 2. Technology Stack

| Layer | Technology | Plan |
| --- | --- | --- |
| Framework | Next.js (App Router) | Free / open source |
| Language | JavaScript | — |
| UI | Bootstrap 5 + React Bootstrap | Free |
| HTTP client | Axios | Free |
| Charts (later phases) | Chart.js + react-chartjs-2 | Free |
| Database | Neon PostgreSQL | Free tier |
| ORM | Prisma | Free |
| Deployment | Vercel | Free (Hobby) |
| Version control | GitHub | Free |

> Only free plans are used. No card details are ever required.

---

## 3. Folder Structure

```
cloudwise/
├── public/                        # Static assets (served as-is)
├── prisma/
│   └── schema.prisma              # Prisma schema (datasource; tables in Phase 2)
├── scripts/
│   ├── check-db.js                # Honest database connection test
│   ├── test-phase2.mjs            # Phase 2 API/page test suite (33 checks)
│   └── test-phase3.mjs            # Phase 3 cost + elasticity suite (69 checks)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/route.js        # GET  /api/health
│   │   │   ├── recommend/route.js     # POST /api/recommend   (Phase 2)
│   │   │   ├── cost-estimate/route.js # POST /api/cost-estimate (Phase 3)
│   │   │   └── simulate/route.js      # POST /api/simulate    (Phase 3)
│   │   ├── dashboard/page.js          # Dashboard page
│   │   ├── workload/page.js           # Phase 2 — workload form
│   │   ├── recommendations/page.js    # Phase 2 — recommendations
│   │   ├── how-we-decide/page.js      # Phase 2 — mandatory rules documentation
│   │   ├── cost-comparison/page.js    # Phase 3 — cost dashboard
│   │   ├── elasticity/page.js         # Phase 3 — elasticity simulator
│   │   ├── layout.js                  # Root layout (Bootstrap + Navbar + Footer)
│   │   ├── page.js                    # Landing page
│   │   ├── globals.css                # CloudWise theme (navy / cyan / light blue)
│   │   └── icon.svg                   # App favicon
│   ├── components/
│   │   ├── Navbar.js                  # Top navigation
│   │   ├── FeatureCard.js             # Reusable feature card
│   │   ├── HealthStatus.js            # Live /api/health widget (client)
│   │   ├── TrafficChart.js            # 24-hour Chart.js line chart
│   │   ├── charts/CwChart.js          # Generic line / bar / stacked chart
│   │   └── Footer.js                  # Footer
│   ├── services/
│   │   ├── healthService.js           # API calls via axios
│   │   ├── recommendationService.js   # ⭐ validation + deterministic rules
│   │   ├── costCalculationService.js  # ⭐ five-option monthly cost engine
│   │   └── elasticityService.js       # ⭐ 24-hour scaling simulation
│   ├── lib/
│   │   └── prisma.js                  # Prisma client singleton
│   ├── config/
│   │   ├── cloudConfig.js             # ⭐ ALL official ABES parameters
│   │   └── trafficTemplates.js        # 24-hour sample templates + hour labels
│   └── utils/
│       ├── format.js                  # ₹ / req-per-sec formatting helpers
│       ├── costHelpers.js             # money rounding / ranking helpers
│       ├── scalingHelpers.js          # ⭐ instance formula + instance catalog
│       └── workloadStorage.js         # sessionStorage bridge between pages
├── .env.example                   # Environment variable template (safe to commit)
├── .gitignore                     # Excludes node_modules, .next, .env* …
├── eslint.config.mjs              # ESLint (flat config)
├── jsconfig.json                  # Path alias: @/  ->  src/
├── next.config.js                 # Next.js config
├── package.json                   # Dependencies & scripts
└── README.md                      # This file
```

---

## 4. Installation

**Prerequisites:** Node.js 18.18+ (Node 20 LTS recommended) and npm.

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/cloudwise.git
cd cloudwise

# 2. Install dependencies (also runs `prisma generate`)
npm install
```

---

## 5. Environment Variables

Create a local env file from the template:

```bash
cp .env.example .env.local
```

Then edit `.env.local` and fill in your Neon connection string (see
[Section 7](#7-neon-database-setup)). The file `.env.local` is listed in
`.gitignore` and must **never** be committed.

| Variable | Purpose | Required |
| --- | --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string (Prisma) | Yes for DB features (Phase 4) |
| `NEXT_PUBLIC_APP_URL` | Public URL of the running app | Yes |
| `NODE_ENV` | `development` / `production` | No (Next sets it) |
| `AI_API_KEY` | Optional AI integration | No |
| `AI_MODEL` | Optional AI model name | No |
| `EXTERNAL_API_KEY` | Optional external API integration | No |

**Nothing in CloudWise requires a paid plan, a card, or an AI key.** The app is
fully functional with only `DATABASE_URL` left empty for Phases 1–3 (only
`npm run db:check` reports it as unconfigured — it never pretends to be
connected).

### 5.1 Setting up `.env.local` (local development)

1. Copy the template: `cp .env.example .env.local`
2. Copy the variable **names** exactly as they appear in `.env.example`.
3. Paste your real credentials as values (never share them in chat, screenshots
   or commits).
4. Test the configuration:
   ```bash
   npm run db:check     # honest DATABASE_URL / Neon connectivity check
   npm run dev          # then open http://localhost:3000/dashboard
   ```
5. Private variables are read with `process.env.X` **only in server code**.
   Only values prefixed `NEXT_PUBLIC_` may reach the browser — CloudWise uses
   exactly one (`NEXT_PUBLIC_APP_URL`), which is public information.

### 5.2 Setting environment variables on Vercel

1. Vercel Dashboard → your project → **Settings → Environment Variables**.
2. Add each variable for **Production**, **Preview** and **Development**.
3. Paste the Neon connection string into `DATABASE_URL` (copy it again from
   Neon for the deployed database — do not reuse a local secret you have shared
   anywhere).
4. Save, then **Redeploy** (env changes only apply to new deployments).
5. Verify: `https://<your-app>.vercel.app/api/health` should return `"success": true`.

### 5.3 Credential safety checklist

- `.env`, `.env.*` are git-ignored; `!.env.example` keeps the template tracked.
- No secret is ever written into `src/`, scripts, docs or API responses.
- If a real credential is ever committed, **deleting the file is not enough** —
  rotate the credential (Neon → reset password / recreate the role; API
  providers → revoke and re-issue the key) and then purge Git history
  (`git filter-repo` or BFG) before pushing.

---

## 6. Local Development

```bash
# Start the dev server (http://localhost:3000)
npm run dev

# Other useful commands
npm run build        # Production build
npm start            # Serve the production build
npm run lint         # ESLint check
npm run db:check     # Test the database connection (honest report)
npm run db:studio    # Open Prisma Studio (DB browser)
```

Open <http://localhost:3000> for the landing page and
<http://localhost:3000/dashboard> for the dashboard.

---

## 7. Neon Database Setup

1. Go to <https://neon.tech> and sign up (free tier — no card required).
2. Create a new project. Neon gives you a **connection string** that looks
   like:

   ```
   postgresql://<user>:<password>@<host>/<database>?sslmode=require
   ```

3. Copy it into `.env.local`:

   ```bash
   DATABASE_URL="postgresql://<user>:<password>@<host>/<database>?sslmode=require"
   ```

4. Verify the connection:

   ```bash
   npm run db:check
   ```

   - ✅ `Connected to Neon PostgreSQL successfully!` → you're done.
   - ❌ It prints the real error and setup instructions — follow them.

> **Note:** Phase 1 intentionally creates **no tables**. The `Scenario`
> model for saved scenarios will be added in Phase 2, followed by
> `npx prisma db push` to create the table.

---

## 8. API Endpoint Documentation

### `GET /api/health`

Public health-check endpoint (no authentication).

**Response — HTTP 200:**

```json
{
  "success": true,
  "service": "cloudwise-api",
  "status": "healthy",
  "problem": 2,
  "commit": "a1b2c3d4e5f6..."
}
```

| Field | Meaning |
| --- | --- |
| `success` | Always `true` when the service is up |
| `service` | Service name (`cloudwise-api`) |
| `status` | `healthy` |
| `problem` | Hackathon problem number (`2`) |
| `commit` | Actual git commit hash of the running deployment (from `VERCEL_GIT_COMMIT_SHA` on Vercel, or read from `.git` locally). Never hard-coded. |

**Try it locally:**

```bash
curl http://localhost:3000/api/health
```

---

## 9. Deployment (Vercel + GitHub)

### 9.1 Push to GitHub

```bash
git init                      # (skip if already a repo)
git add .
git commit -m "Phase 1: project setup and infrastructure"
git branch -M main
git remote add origin https://github.com/<your-username>/cloudwise.git
git push -u origin main
```

### 9.2 Deploy on Vercel

1. Go to <https://vercel.com> and sign up with GitHub (free Hobby plan).
2. **Add New → Project** and import the `cloudwise` repository.
3. Vercel auto-detects Next.js — no build settings needed.
4. Add the environment variable:
   - **Settings → Environment Variables → Add**
   - Name: `DATABASE_URL`, Value: your Neon connection string.
5. Click **Deploy**. Your app is live at
   `https://cloudwise-<your-name>.vercel.app`.

### 9.3 Verify the deployment

```bash
curl https://cloudwise-<your-name>.vercel.app/api/health
```

The `commit` field should show the real git hash of your latest push —
proof that the deployment is running your code.

---

## 10. Central Configuration (Important!)

All official ABES parameters live in **`src/config/cloudConfig.js`**:

- **System parameters** — 70% target utilization, 1 min instance,
  1-hour scale-up delay, 30-day billing month (720 hours).
- **Rate card** — IaaS Small/Medium/Large, Reserved IaaS (40% discount),
  PaaS, SaaS, on-premise (₹2,40,000 / 36 months / ₹3,000 per month),
  storage (₹2/GB-month) and data transfer (₹5/GB).

**Rule for all future code:** import values from this file — never
duplicate them:

```js
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
```

---

## 11. Roadmap

| Phase | Deliverable | Status |
| --- | --- | --- |
| 1 | Project setup, theme, central config, DB connection, health endpoint | ✅ Done |
| 2 | Workload analysis form, deterministic recommendation engine, `/how-we-decide` | ✅ Done |
| 3 | Monthly cost comparison + 24-hour elasticity simulator | ✅ Done |
| 4 | Saved scenarios (Neon + Prisma persistence), auth-free scenario sharing | 🔜 Next |

---

## 12. Phase 2 — Workload Analysis & Recommendation Engine

### Pages

| Route | What it does |
| --- | --- |
| `/workload` | 4-section form (basic info, 24-hour traffic, storage/transfer, technical requirements) with live validation + Chart.js preview |
| `/recommendations` | Service model, deployment model, workload summary, traffic analysis, next steps |
| `/how-we-decide` | Mandatory documentation: every model defined, decision tables, service-vs-deployment distinction, decision-flow diagram |

### API

`POST /api/recommend` → `200` with `{ success, data }`, `400` for invalid input
(field-level `errors`), `405` for any other method.

### Decision rules (application-level, documented, deterministic)

Service model — first match wins:

| Rule | Condition | Result |
| --- | --- | --- |
| S1 | OS-level control required = Yes | **IaaS** |
| S2 | OS control = No, ready-made application | **SaaS** |
| S3 | OS control = No, own application code | **PaaS** |
| S4 | OS control = No, delivery = Not sure | **PaaS** + documented assumption |

Deployment model:

| Rule | Condition | Result |
| --- | --- | --- |
| D1 | Data must stay on campus = No | **Public Cloud** |
| D2 | Campus = Yes, non-restricted parts may run outside = Yes | **Hybrid Cloud** |
| D3 | Campus = Yes, nothing may run outside = No | **Private Cloud** |
| D4 | Campus = Yes, outside = Not sure | peak ≥ 2× average (or peak > 400 req/s) → **Hybrid**, else **Private** |
| D5 | Multiple organisations share the platform | **Community Cloud** — explained, never auto-recommended |

> These are CloudWise rules, **not** official ABES-mandated formulas. The
> applied rule is displayed on every recommendation.

State between pages lives in `sessionStorage` (`cloudwise.workload`) only — no
database records until Phase 4.

---

## 13. Phase 3 — Cost Comparison & Elasticity Simulator

### Pages

| Route | What it does |
| --- | --- |
| `/cost-comparison` | Five options (on-demand IaaS, reserved IaaS, PaaS, SaaS, on-premise) with compute / storage / transfer / total, charts, cheapest & most-expensive indicators, per-option drill-down |
| `/elasticity` | Hour-by-hour auto-scaling simulation with the 1-hour scale-up delay, 4 charts, SLA breach table, fixed-vs-elastic comparison |

Both pages redirect to `/workload` when the tab has no workload.

### APIs

- `POST /api/cost-estimate` — `{ workloadName?, users, storageGb, dataTransferGb, hourlyTraffic[24] }`
- `POST /api/simulate` — `{ hourlyTraffic[24], instanceType, useCustomParams?, targetUtilization?, minInstances?, scaleUpDelayHours? }`

Both return `400` with `errors` for invalid input and `405` for wrong methods.

### Formulas (the viva answers)

**Instances needed** (used by both features, implemented once in
`src/utils/scalingHelpers.js`):

```text
instances = CEILING( requests per second / (instance capacity × 0.70) )
            but never fewer than 1
```

Why 0.70: the official target utilization — we keep 30% headroom so a machine
is never driven to 100% CPU.

**Cost comparison** (month = 30 identical days = 720 hours):

| Option | Compute formula |
| --- | --- |
| On-demand IaaS | `Σ over 24 h (instances × ₹rate) × 30` |
| Reserved IaaS | `peak instances × rate × (1 − 0.40) × 720` (billed for all 720 h) |
| PaaS | `Σ over 24 h (CEILING(rps / (150 × 0.70)) × ₹6) × 30` |
| SaaS | `users × ₹150` (unlimited capacity) |
| On-premise | `units × (2,40,000 ÷ 36 + 3,000)`, `units = CEILING(peak ÷ 400)` |

Storage `= GB × ₹2` and transfer `= GB × ₹5` are identical for every option
(same official rates, no invented fees).

**VM size rule:** smallest size whose single instance covers the peak at 70%
(Small ≤ 70, Medium ≤ 140, otherwise Large, then scale out). The rate card is
linear (₹0.04 per req/s of capacity for all sizes), so no size is cheaper per
unit of capacity.

**Elasticity simulation order of operations per hour:**
0. instances scheduled earlier become available *before* the hour starts;
1. read the hour's traffic; 2. compute required = CEILING(rps/(cap×0.70));
3. active = instances running; 4. usable = active × cap × 0.70;
5. breach if traffic > usable (record shortfall); 6. cost = active × rate;
7. if required > active, schedule the difference for `hour + 1`; if
required < active, scale down immediately (never below 1).

**SLA breach:** `traffic demand > active instances × capacity × 70%`.
Breaches are caused by the one-hour delay: at hour *h* we only learn we are
short, and the machines start serving at *h+1*.

**Waste / savings:**
- `waste % = (fixed instance-hours − required instance-hours) ÷ fixed instance-hours × 100`
- `savings = fixed 24-h cost − elastic 24-h cost` (a negative value is reported
  honestly as "elastic cost more")

24-hour results are extrapolated to a month (×30) and always labelled as an
extrapolation.

### Tests

```bash
npm run build && npm start        # terminal 1
npm run test:phase2               # terminal 2 — 33 checks
npm run test:phase3               # terminal 2 — 69 checks
```

Both suites hit the real running API (no mocks). The Phase 3 suite contains
hand-computed expectations with the arithmetic written in comments.

---

## License

Built for educational purposes — ABES Cloud Hackathon 2026.
