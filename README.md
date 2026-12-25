# ☁️ CloudWise

**Cloud Workload Analysis & Cost Optimization**

Analyze your application workload, discover suitable cloud deployment options, compare
infrastructure costs, and understand how elastic scaling can improve resource utilization.

CloudWise is a self-contained analysis tool. It recommends a service model (IaaS, PaaS,
SaaS) and a deployment model (public, private, hybrid) for a workload, prices five
deployment options for a month, and simulates 24 hours of auto-scaling — all from a single
workload configuration, with every rule and every rate documented in the product.

> **Pricing notice:** all figures use the **CloudWise Reference Pricing Model** — illustrative
> rates used to compare options on equal terms. They are **not** live market prices,
> provider quotations or actual charges. CloudWise is not affiliated with any cloud
> provider.

---

## 1. What the product does

| Capability | Where it lives |
| --- | --- |
| Configure a workload (users, request rates, 24-hour traffic curve, storage, transfer, technical requirements) | `/workspace` → *Workload Configuration* |
| Recommended service model + deployment model, with rule, reasons, pros/cons and an alternative | `/workspace` → *Cloud Recommendation* |
| Monthly cost of on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise | `/workspace` → *Monthly Cost Comparison* |
| 24-hour elasticity simulation with one-hour scale-up delay, SLA breach detection and fixed-vs-elastic comparison | `/workspace` → *Elasticity Simulator* |
| Save, reopen, share and compare analyses | `/scenarios`, `/scenarios/[id]`, `/scenarios/compare` |
| Full rule set, pricing model and formulas | `/how-it-works` |
| Product overview and disclaimers | `/about` |

Everything is on one page (`/workspace`) because the three results must agree with each
other: one workload, one calculation pass, three answers.

---

## 2. Technology stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router) |
| Language | JavaScript |
| UI | Bootstrap 5 + React-Bootstrap, custom CloudWise theme |
| Charts | Chart.js via react-chartjs-2 |
| Database | PostgreSQL — Neon (free tier works well) |
| Database driver | `@neondatabase/serverless` (HTTPS, no connection pool) |
| Data access | Native parameterised SQL in `src/services/scenarioService.js` — no ORM |
| Hosting | Vercel |

---

## 3. Folder structure

```
cloudwise/
├── db/
│   └── migrations/
│       ├── 0001_create_scenarios.sql  # scenarios table + indexes + constraints
│       └── README.md                  # How migrations work
├── scripts/
│   ├── db-check.mjs                   # Honest database connectivity check
│   ├── db-migrate.mjs                 # Applies db/migrations/*.sql
│   ├── test-app.mjs                   # Routes, workspace, rules, validation (53 checks)
│   ├── test-calculations.mjs          # Hand-verified cost + elasticity maths (63 checks)
│   ├── test-scenarios.mjs             # Saved-scenario SQL CRUD, shares, update (55 checks)
│   └── test-scenarios.mjs             # Saved-scenario CRUD (21 checks with a database)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/route.js       # POST /api/analyze      (one workload → three results)
│   │   │   ├── recommend/route.js     # POST /api/recommend    (recommendation only)
│   │   │   ├── cost-estimate/route.js # POST /api/cost-estimate
│   │   │   ├── simulate/route.js      # POST /api/simulate
│   │   │   ├── scenarios/route.js     # GET/POST /api/scenarios
│   │   │   ├── scenarios/[id]/route.js       # GET/DELETE one scenario
│   │   │   ├── scenarios/compare/route.js    # GET comparison payload
│   │   │   └── health/route.js        # GET /api/health
│   │   ├── workspace/page.js          # ⭐ Cloud Analysis Workspace (the product core)
│   │   ├── scenarios/page.js          # Saved scenario library
│   │   ├── scenarios/[id]/page.js     # One saved analysis (shareable URL)
│   │   ├── scenarios/compare/page.js  # Side-by-side comparison
│   │   ├── how-it-works/page.js       # Rules, pricing model, formulas, decision flow
│   │   ├── about/page.js              # Product overview + disclaimers
│   │   ├── dashboard/page.js          # Feature entry points + reference configuration
│   │   ├── page.js                    # Home
│   │   ├── layout.js · globals.css · icon.svg
│   ├── components/
│   │   ├── analysis/
│   │   │   ├── WorkloadForm.js         # Section 1 (controlled form)
│   │   │   ├── RecommendationSection.js# Section 2 renderer
│   │   │   ├── CostSection.js          # Section 3 renderer
│   │   │   └── ElasticitySection.js    # Section 4 renderer + simulator controls
│   │   ├── charts/CwChart.js           # Line / bar / stacked chart wrapper
│   │   ├── TrafficChart.js · Navbar.js · Footer.js · FeatureCard.js · HealthStatus.js
│   ├── services/
│   │   ├── analysisService.js          # Orchestrator: workload → recommendation + cost + elasticity
│   │   ├── recommendationService.js    # Validation + deterministic decision rules
│   │   ├── costCalculationService.js   # Five-option monthly cost engine
│   │   ├── elasticityService.js        # Hour-by-hour scaling simulation
│   │   ├── scenarioService.js          # Saved-scenario persistence
│   │   └── healthService.js
│   ├── config/
│   │   ├── cloudConfig.js              # ⭐ Reference configuration + pricing model
│   │   └── trafficTemplates.js         # 24-hour sample templates, hour labels
│   ├── utils/
│   │   ├── scalingHelpers.js           # The instance formula + machine catalogue
│   │   ├── costHelpers.js              # Money rounding / ranking / formatting
│   │   ├── workloadStorage.js          # sessionStorage bridge
│   │   └── format.js
│   └── lib/db.js                       # Neon serverless connection (null when unconfigured)
├── .env.example · .gitignore · eslint.config.mjs · jsconfig.json
├── next.config.js                      # Legacy route redirects
├── package.json · README.md
```

---

## 4. Installation

```bash
npm install          # installs Next.js, React, Bootstrap and @neondatabase/serverless
cp .env.example .env.local
npm run dev          # http://localhost:3000
```

---

## 5. Environment variables

| Variable | Purpose | Required |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (saved scenarios) | Optional — analyses work without it |
| `NEXT_PUBLIC_APP_URL` | Public URL of the app | Yes |
| `NODE_ENV` | `development` / `production` | No (Next sets it) |
| `AI_API_KEY` | Reserved for optional AI features | No |
| `AI_MODEL` | Reserved for optional AI features | No |
| `EXTERNAL_API_KEY` | Reserved for optional integrations | No |

Nothing requires a paid plan, a card, or an AI key.

### 5.1 Local setup

1. `cp .env.example .env.local`
2. Copy the variable **names** exactly as they appear in `.env.example`.
3. Fill in your real values (never share them in chat, screenshots or commits).
4. Verify:
   ```bash
   npm run db:check      # honest DATABASE_URL / connectivity check
   npm run dev           # open http://localhost:3000/dashboard
   ```
5. Private variables are read with `process.env.X` **only in server code**. Only
   `NEXT_PUBLIC_*` values reach the browser — CloudWise uses exactly one, which is public
   information.

### 5.2 Database setup (saved scenarios)

There is no ORM. The schema is plain SQL and the queries are plain SQL.

1. Create a free database at [neon.tech](https://neon.tech) → **Connect** → copy the
   connection string (it looks like `postgresql://user:password@host/db?sslmode=require`).
2. Put it in `.env.local` as `DATABASE_URL="…"`.
3. Create the table: `npm run db:migrate`
   (`npm run db:migrate:status` shows what is applied / pending).
4. Verify the connection **for real**: `npm run db:check`
   → prints the PostgreSQL server version and the number of saved scenarios.

How it is wired:

```
Route Handler (/api/scenarios/*)
        │  validate input (no SQL here)
        ▼
scenarioService.js  ── parameterised SQL ($1, $2, …) ──▶
        │
        ▼
src/lib/db.js  ── neon() from @neondatabase/serverless ──▶ Neon PostgreSQL (HTTPS)
```

`@neondatabase/serverless` sends each query over HTTPS instead of holding a TCP
connection open, which is what serverless functions need. Read `db/migrations/README.md`
before adding a migration.

### Saved-scenario behaviour

- Saving recomputes the analysis **on the server** from the submitted workload, then stores a
  snapshot (`workload` + `inputs` + `results` JSONB). A saved scenario keeps the numbers it was
  saved with.
- Every scenario has two identifiers: an internal `id` (uuid) and a public share token
  `shareId`. The shareable link is `/scenarios/s/<shareId>` — it never exposes the internal id.
- Scenarios can be **renamed** or **re-saved with a new workload** (`PATCH /api/scenarios/[id]`
  — the analysis is recomputed server-side), deleted, restored into the workspace, and compared
  two to four at a time (`/scenarios/compare?ids=a,b`).
- Database problems are reported plainly: `503` “database unreachable / storage not configured”
  or “run `npm run db:migrate` to create the table” — never a fake success state, and never a
  raw connection string in the response.

Without `DATABASE_URL` the app runs fully except for saving scenarios: the scenario pages
say **“Scenario storage is not configured”** with setup steps, and `POST /api/scenarios`
returns `503`. Nothing is faked or silently kept in memory.

### 5.3 Vercel deployment

1. Import the repository into Vercel.
2. Project → **Settings → Environment Variables** → add `DATABASE_URL` and
   `NEXT_PUBLIC_APP_URL` for Production, Preview and Development.
3. Redeploy (environment changes only apply to new deployments).
4. Verify `https://<your-app>.vercel.app/api/health` returns `"success": true`.
5. Run `npm run db:migrate` once against the production database (locally, with the Neon
   production `DATABASE_URL` in `.env.local`).

### 5.4 Credential safety

- `.env`, `.env.*` are git-ignored; `!.env.example` keeps the template tracked.
- No secret is written into source, docs, logs or API responses.
- If a credential is ever committed, deleting the file is not enough: **rotate it** (reset
  the database password / revoke and re-issue the key) and purge Git history with
  `git filter-repo` or BFG before pushing.

---

## 6. How the analysis works

### 6.1 One workload, one calculation pass

The workspace holds a single workload object. Pressing **Calculate** sends it to
`POST /api/analyze`, which runs all three engines in one pass and returns one bundle:

```text
workload ──► recommendationService  ──► service + deployment model
         ├─► costCalculationService ──► five monthly options
         └─► elasticityService      ──► 24-hour simulation
```

`analysisService.js` is the orchestrator; the maths stays in the three service modules. No
page component contains calculation logic, and no formula is duplicated.

### 6.2 Instances needed (single source of truth)

```text
instances = CEILING( requests per second ÷ (instance capacity × 0.70) ), minimum 1
```

Implemented once in `src/utils/scalingHelpers.js` and imported by the cost engine and the
simulator. 0.70 is the reference target utilization — 30% headroom so a machine is never
driven to 100% CPU.

### 6.3 Cost comparison

A month is modelled as 30 identical days of the submitted curve (720 billing hours).

| Option | Compute formula |
| --- | --- |
| On-demand IaaS | `Σ₂₄(instances × rate) × 30` |
| Reserved IaaS | `peakInstances × rate × (1 − 0.40) × 720` (billed for all 720 h) |
| PaaS | `Σ₂₄(CEILING(rps ÷ (150 × 0.70)) × ₹6) × 30` |
| SaaS | `users × ₹150` (unlimited capacity) |
| On-premise | `units × (2,40,000 ÷ 36 + 3,000)`, `units = CEILING(peak ÷ 400)` — multiplied exactly, then rounded **once** at the end (2 units = ₹19,333.33, not ₹19,333.34) |

Storage `GB × ₹2` and transfer `GB × ₹5` use the same rates for every option. Machine-size
rule: the smallest IaaS size whose single instance covers the peak at 70% (Small ≤ 70 req/s,
Medium ≤ 140, otherwise Large, then scale out) — the rate card is linear, so no size is
cheaper per unit of capacity.

### 6.4 Elasticity simulation

Per hour: instances scheduled earlier arrive **before** the hour starts → read demand →
`required = CEILING(rps ÷ (capacity × 0.70))` → usable capacity = active × capacity × 0.70 →
breach if demand > usable → cost = active × rate → schedule the shortfall for the next hour,
or scale down immediately (never below the minimum).

Because scale-up is reactive, a fast spike produces a visible SLA breach: knowing you need a
machine and having it running are two different things. A delay of `0` is honoured literally —
the fleet grows in the same hour, so the simulator never reports a breach that the delay
setting says cannot happen, and never claims savings that ignore the capacity it actually
provisioned. Fixed provisioning is compared
against elastic scaling with explicit definitions for waste and savings; if elastic costs
more, the UI says so.

---

## 7. API reference

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/health` | GET | Liveness probe, identical payload to `/api/health` |
| `/api/health` | GET | Health + real git commit (`success, service, status, problem, commit`) |
| `/api/estimate` | POST | Workload → complete five-option cost breakdown (the required estimate endpoint) |
| `/api/analyze` | POST | One workload → recommendation + cost + elasticity |
| `/api/recommend` | POST | Recommendation only |
| `/api/simulate` | POST | 24-hour elasticity simulation |
| `/api/cost-estimate` | POST | **Alias** of `/api/estimate` (re-exports the same handlers — one implementation) |
| `/api/scenarios` | GET / POST | List saved scenarios / save one |
| `/api/scenarios/[id]` | GET / PATCH / DELETE | Read, rename or delete one scenario |
| `/api/scenarios/[id]/share` | GET | Share token for one scenario |
| `/api/scenarios/s/[shareId]` | GET | Read a scenario through its share link |
| `/api/scenarios/compare` | GET | `?ids=a,b` → snapshots for comparison |

### Request body shape

Every POST route accepts the workload **either nested or flat**, and the two forms return
byte-identical results:

```jsonc
{ "workload": { "users": 1000, ... }, "instanceType": "iaasSmall" }   // nested
{ "users": 1000, ... }                                               // flat
```

`src/lib/payload.js` (`unwrapWorkload`) is the only place that reads the body shape, so no
route can drift back to accepting just one of the two.

All GET requests on POST-only routes answer **405** with an `Allow` header.

Examples:

```bash
# Health (both paths return the same payload)
curl localhost:3000/health
curl localhost:3000/api/health

# Cost breakdown only — the required estimate endpoint
curl -X POST localhost:3000/api/estimate \
  -H 'Content-Type: application/json' \
  -d '{"workload":{"users":1000,"avgRps":100,"peakRps":100,
       "hourlyTraffic":[100,100,100,100,100,100,100,100,100,100,100,100,
                        100,100,100,100,100,100,100,100,100,100,100,100],
       "storageGb":100,"dataTransferGb":200}}'

# Full analysis
curl -X POST localhost:3000/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"workload":{"workloadName":"Student Portal","applicationType":"College ERP / Student Portal",
       "appDelivery":"own","users":5000,"avgRps":25,"peakRps":62,
       "hourlyTraffic":[2,2,2,2,2,3,5,12,35,55,62,58,48,42,50,58,54,40,25,15,9,6,4,3],
       "storageGb":200,"dataTransferGb":400,"osControl":"no","campusRestriction":"yes",
       "nonRestrictedOutside":"yes"},"instanceType":"iaasSmall"}'

# Save it
curl -X POST localhost:3000/api/scenarios -H 'Content-Type: application/json' \
  -d '{"name":"Semester plan","workload":{…}}'
```

Validation failures return `400` with field-level `errors`; wrong HTTP methods return `405`;
missing storage returns `503`.

---

## 8. Routes and redirects

| Route | What it is |
| --- | --- |
| `/` | Home |
| `/dashboard` | Feature entry points + reference configuration |
| `/workspace` | Cloud Analysis Workspace (sections: `#workload`, `#recommendation`, `#cost`, `#elasticity`) |
| `/scenarios` | Saved scenario library |
| `/scenarios/[id]` | One saved analysis (shareable URL) |
| `/scenarios/compare?ids=…` | Compare 2–4 saved scenarios |
| `/how-it-works` | Rules, pricing model, decision tables, flow diagram |
| `/about` | Product overview and disclaimers |

The former separate feature pages permanently redirect into the workspace (configured in
`next.config.js`, so old links never break):

| Old route | Redirects to |
| --- | --- |
| `/workload` | `/workspace#workload` |
| `/recommendations` | `/workspace#recommendation` |
| `/cost-comparison` | `/workspace#cost` |
| `/elasticity` | `/workspace#elasticity` |
| `/how-we-decide` | `/how-it-works` |

---

## 9. Testing

```bash
npm run build && npm start        # terminal 1
npm test                          # routes, workspace, rules, validation
npm run test:calc                 # hand-verified cost + elasticity maths
npm run test:scenarios            # saved-scenario CRUD (needs DATABASE_URL + db:migrate)
```

All suites call the real running API — no mocks. Current state: **64** checks in `npm test`,
**70** in `npm run test:calc`, **56** in `npm run test:scenarios` (1 skipped when no database
is configured). With no `DATABASE_URL`, `test:scenarios` verifies the honest `503` path and
reports the CRUD tests as **skipped** rather than passing them silently.

`npm test` additionally pins the mandatory endpoints: `GET /health` must equal
`GET /api/health`, `POST /api/estimate` must accept nested **and** flat bodies, return all five
options, agree with `/api/cost-estimate`, and answer `405`/`400` correctly.
`npm run test:calc` §10 holds regression guards for the two formula bugs fixed during
end-to-end verification: the on-premise per-unit rounding drift and the zero-hour scale-up
delay that never grew the fleet.

`test:scenarios` covers: create (including the generated share id), list, read by id, read by
share token, update (name/description and workload → server-side re-analysis), delete, compare,
empty list, invalid ids, SQL-injection-shaped input, Unicode round-trip, and the 404/400/503
failure paths.

---

## 10. Configuration

All reference parameters and rates live in **`src/config/cloudConfig.js`** and nowhere else:

- **Reference configuration** — 70% target utilization, 1 minimum instance, 1-hour scale-up
  delay, 30-day billing month (720 hours).
- **Pricing model** — IaaS Small/Medium/Large, Reserved IaaS (40% discount), PaaS, SaaS,
  on-premise, storage and data transfer.

```js
import { SYSTEM_PARAMS, RATE_CARD } from "@/config/cloudConfig";
```

Changing a value there updates every calculation, chart and API response.

---

## 11. License

Built for educational and demonstration purposes. Pricing is illustrative and CloudWise is
not affiliated with any cloud provider.
