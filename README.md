# ☁️ CloudWise

**Your intelligent cloud service and cost advisor** — built for the
**ABES Cloud Hackathon 2026, Problem 2**.

CloudWise helps users analyze workloads, compare cloud service models
(IaaS / PaaS / SaaS / on-premise) using the official ABES rate card, and
simulate elastic auto-scaling — so they can pick the right service and
keep costs under control.

> **Current status: Phase 1 — Project setup & infrastructure.**
> The app shell, theme, central configuration, database connection setup
> and health endpoint are ready. The recommendation engine, cost
> calculator and elasticity simulation arrive in later phases.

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
│   └── check-db.js                # Honest database connection test
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── health/
│   │   │       └── route.js       # GET /api/health
│   │   ├── dashboard/
│   │   │   └── page.js            # Dashboard page
│   │   ├── layout.js              # Root layout (Bootstrap + Navbar + Footer)
│   │   ├── page.js                # Landing page (Welcome + feature cards)
│   │   ├── globals.css            # CloudWise theme (navy / cyan / light blue)
│   │   └── icon.svg               # App favicon
│   ├── components/
│   │   ├── Navbar.js              # Top navigation
│   │   ├── FeatureCard.js         # Reusable feature card
│   │   ├── HealthStatus.js        # Live /api/health widget (client)
│   │   └── Footer.js              # Footer
│   ├── services/
│   │   └── healthService.js       # API calls via axios
│   ├── lib/
│   │   └── prisma.js              # Prisma client singleton
│   ├── config/
│   │   └── cloudConfig.js         # ⭐ ALL official ABES parameters
│   └── utils/
│       └── format.js              # ₹ / req-per-sec formatting helpers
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

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes (for DB features) | Neon PostgreSQL connection string |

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

| Phase | Deliverable |
| --- | --- |
| **1 (current)** | Project setup, theme, config, DB connection, health endpoint |
| 2 | Workload analysis + recommendation engine |
| 3 | Cost optimization calculator |
| 4 | Elasticity simulation + Chart.js charts |
| 5 | Saved scenarios (Neon persistence) + polish |

---

## License

Built for educational purposes — ABES Cloud Hackathon 2026.
