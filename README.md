# CloudWise

## 1. Project overview

**CloudWise analyses workloads, recommends cloud models, compares costs, and simulates elastic scaling.**

- **Project:** CloudWise
- **Student name:** HARSHITA BHARDWAJ
- **University roll number:** 2500321540070
- **Problem chosen:** Problem 2 — CloudWise
- **Summary:** CloudWise helps a startup evaluate cloud service models, deployment models, monthly costs, and elastic scaling using a workload's traffic pattern.

All prices are from the fictional ABES Cloud rate card supplied in the problem statement. They are simulated educational values, not live provider prices or actual charges.

## 2. System parameters

The official problem parameters are centralised in `src/config/cloudConfig.js`. The pricing and system rules should be changed only in this file.

| Parameter | Value |
|---|---:|
| Target utilisation | 70% per instance |
| Minimum instances | 1 at every hour |
| Scale-up delay | 1 hour |
| Billing month | 30 days / 720 hours |
| IaaS Small | ₹4/hour; 100 requests/second |
| IaaS Medium | ₹8/hour; 200 requests/second |
| IaaS Large | ₹16/hour; 400 requests/second |
| Reserved IaaS | 40% discount; billed for all 720 hours |
| PaaS app instance | ₹6/hour; 150 requests/second |
| SaaS subscription | ₹150/user/month; unlimited capacity in the rate card |
| On-premise server | ₹2,40,000 one-time cost amortised over 36 months, plus ₹3,000/month upkeep; 400 requests/second |
| Storage | ₹2/GB-month |
| Data transfer out | ₹5/GB |

The instance requirement is calculated as:

```text
instances = max(1, ceiling(
  requests_per_second / (instance_capacity * 0.70)
))
```

A newly required instance after scale-up is available from the next hour, in accordance with the one-hour delay.

## 3. Technical architecture

### Architecture diagram

```mermaid
flowchart TD
    U[User / Browser] --> V[Vercel-hosted Next.js application]
    V --> UI[React UI and Cloud Analysis Workspace]
    UI --> API[Next.js Route Handlers]
    API --> A[Analysis Orchestrator]
    A --> R[Recommendation Engine]
    A --> C[Cost Calculation Engine]
    A --> E[Elasticity Simulation Engine]
    API --> S[Scenario Service]
    S --> DB[(Neon PostgreSQL)]
    API --> H[Health Endpoint]
```

### Components and service models

| Layer | Technology / service | Service model | Why it is used |
|---|---|---|---|
| Frontend and application hosting | Next.js hosted on Vercel | PaaS | Provides managed application deployment and hosting without managing virtual machines. |
| Backend/API | Next.js Route Handlers on Vercel | PaaS | Runs API logic as managed serverless functions. |
| Database | Neon PostgreSQL | PaaS / managed database service | Provides managed PostgreSQL storage without self-managing database servers. |
| Application interface | React, Bootstrap 5, React-Bootstrap | Application framework/libraries | Builds the responsive user interface; these are software libraries, not separate cloud services. |
| Charts | Chart.js and react-chartjs-2 | Application libraries | Displays cost, traffic, and elasticity results. |
| Persistence | PostgreSQL through `@neondatabase/serverless` and parameterised SQL | PaaS-backed data access | Stores saved scenario snapshots in the managed database. |

**Deployment model:** The deployed application uses public-cloud hosting through Vercel and a managed cloud database through Neon. The application does not deploy private-cloud, hybrid-cloud, or community-cloud infrastructure; those are deployment-model concepts considered by the recommendation engine.

### Main application flow

1. A user enters workload details and a 24-hour traffic curve in `/workspace`.
2. `POST /api/analyze` sends the workload to the analysis service.
3. The recommendation engine selects a service model and deployment model and explains the decision.
4. The cost engine compares on-demand IaaS, reserved IaaS, PaaS, SaaS, and on-premise costs.
5. The elasticity engine simulates hourly instance requirements, scale-up delay, SLA breaches, fixed provisioning, waste, and savings.
6. The user can save the analysis to PostgreSQL, reopen it, share it, or compare saved scenarios.

### Main code locations

- `src/config/cloudConfig.js` — official system parameters and fictional rate card.
- `src/config/trafficTemplates.js` — sample 24-hour traffic templates.
- `src/services/analysisService.js` — analysis orchestration.
- `src/services/recommendationService.js` — recommendation rules.
- `src/services/costCalculationService.js` — monthly cost calculations.
- `src/services/elasticityService.js` — hourly elasticity simulation.
- `src/services/scenarioService.js` — scenario persistence.
- `src/lib/db.js` — Neon database connection.
- `src/app/api/` — API route handlers.
- `db/migrations/` — SQL database migrations.

## 4. Proof of zero cost

CloudWise is designed to run using free-tier services. The application uses the following services:

| Layer | Service | Plan used |
|---|---|---|
| Frontend and serverless application hosting | Vercel | [CONFIRM PLAN] |
| PostgreSQL database | Neon | [CONFIRM PLAN] |
| Source-code hosting | GitHub | [CONFIRM PLAN] |

**Zero-cost declaration — complete this only after checking your accounts:**

- [ ] I used only free-tier services for this submission.
- [ ] I did not enter a credit/debit card for these services.
- [ ] I did not activate a paid plan, paid trial, or pay-as-you-go billing.
- [ ] I checked the current usage limits of the services used.

Replace the plan placeholders and tick the declaration only when each statement is true. Do not claim zero cost if any service was upgraded or incurred charges.

## 5. Scaling to 800 users

The workload form accepts a user count and request-rate inputs. The cost and elasticity engines calculate from the submitted requests per second and the configured capacity of each instance.

If 800 students use the application at the same time, the actual load depends on how frequently each student sends requests, the duration of requests, and the workload's traffic pattern. **800 users does not automatically mean 800 requests per second.**

The first bottleneck cannot be stated with certainty without load testing. Potential bottlenecks include:

1. **Serverless function concurrency or execution limits:** a burst of simultaneous requests may exceed the hosting plan's available concurrency or request limits.
2. **Database connection/query capacity:** scenario saves, reads, and comparisons can put pressure on the managed PostgreSQL service.
3. **Database query latency:** slow or repeated queries can increase response time even when the frontend remains available.
4. **Request volume and bandwidth:** a large burst can reach platform request or transfer limits.

The application uses Vercel-hosted serverless route handlers, so the hosting platform manages function execution and scaling within its plan limits. Neon provides a separately managed PostgreSQL database. This reduces the need to provision and maintain application servers manually, but it does **not** guarantee unlimited capacity.

For a real 800-user deployment, the next steps would be to load-test representative traffic, measure API latency and error rates, inspect database query performance, and compare observed demand with the hosting and database plan limits. The application should be scaled or optimised based on those measurements.

**Load-test status:** [NOT LOAD-TESTED / TESTED — ADD TOOL, DATE, CONCURRENCY, RESULTS]

## 6. Setup and API

### Prerequisites

- Node.js version compatible with the project's Next.js version.
- npm.
- A PostgreSQL database such as Neon for persistent saved scenarios.

### Run locally (Windows PowerShell)

```powershell
git clone https://github.com/Harshita2007-code/CloudWise.git
cd CloudWise
npm ci
Copy-Item .env.example .env.local
```

Set the values in `.env.local`. At minimum, configure the public application URL. Configure `DATABASE_URL` with your Neon PostgreSQL connection string to enable persistent saved scenarios.

```powershell
npm run db:migrate
npm run db:check
npm run dev
```

Open `http://localhost:3000`.

If the database is not configured, workload analysis can still run, but scenario persistence is unavailable. The API reports that storage is not configured rather than pretending that a scenario was saved.

### Environment variables

| Variable | Purpose | Required |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public URL of the application | Set for the deployed environment |
| `DATABASE_URL` | Neon PostgreSQL connection string | Required for saved scenarios |
| `NODE_ENV` | Runtime environment | Set by the platform in deployment |
| `AI_API_KEY` | Reserved optional AI integration setting | No working AI feature is claimed |
| `AI_MODEL` | Reserved optional AI model setting | No working AI feature is claimed |
| `EXTERNAL_API_KEY` | Reserved optional integration setting | Not required for core functionality |

Never commit `.env.local`, database credentials, API keys, or other secrets. `.env.example` contains variable names and placeholders only.

### Database migrations

```powershell
npm run db:migrate
npm run db:migrate:status
npm run db:check
```

Migration files are in `db/migrations/`. The project uses plain SQL and parameterised queries; it does not use an ORM.

### API reference

| Endpoint | Method | Purpose |
|---|---|---|
| `/health` | GET | Required health check for evaluation |
| `/api/health` | GET | Health-check payload; same payload as `/health` |
| `/api/estimate` | POST | Required endpoint; accepts workload JSON and returns the five-option cost breakdown |
| `/api/analyze` | POST | Returns recommendation, cost comparison, and elasticity analysis for one workload |
| `/api/recommend` | POST | Returns service-model and deployment-model recommendations |
| `/api/simulate` | POST | Runs the 24-hour elasticity simulation |
| `/api/cost-estimate` | POST | Compatibility alias for `/api/estimate` |
| `/api/scenarios` | GET | Lists saved scenarios |
| `/api/scenarios` | POST | Saves a scenario after server-side recalculation |
| `/api/scenarios/[id]` | GET | Retrieves a saved scenario |
| `/api/scenarios/[id]` | PATCH / PUT | Updates a scenario |
| `/api/scenarios/[id]` | DELETE | Deletes a scenario |
| `/api/scenarios/compare?ids=id1,id2` | GET | Retrieves two to four scenarios for comparison |
| `/api/scenarios/share/[shareId]` | GET | Retrieves a scenario using its public share identifier |

#### Required estimate endpoint

`POST /api/estimate` accepts a JSON object containing a workload. The route accepts the workload directly or in the supported wrapped payload shape, validates the input, and returns a JSON response with the complete cost estimate.

Example request shape (use valid workload values from the application's form):

```json
{
  "workload": {
    "users": 1000,
    "avgRps": 100,
    "peakRps": 100,
    "hourlyTraffic": [
      100, 100, 100, 100, 100, 100,
      100, 100, 100, 100, 100, 100,
      100, 100, 100, 100, 100, 100,
      100, 100, 100, 100, 100, 100
    ],
    "storageGb": 100,
    "dataTransferGb": 200
  }
}
```

The example uses the workload field names and nested request shape documented in the project README. The values are illustrative test inputs, not a required benchmark.

Expected behaviour:
- `200` — valid estimate returned as JSON.
- `400` — invalid JSON, missing workload, or invalid input; field-level errors are returned where applicable.
- `405` — unsupported HTTP method.

### Run tests

```powershell
npm run build
npm test
npm run test:calc
npm run test:scenarios
```

The scenario tests require a configured database and applied migrations for full database CRUD verification. Record the actual output from your final run; do not report skipped database tests as passed.

## 7. Important links

- **Live application:** [ADD DEPLOYED FRONTEND URL]
- **Required health endpoint:** [ADD DEPLOYED URL]/health
- **GitHub repository:** https://github.com/Harshita2007-code/CloudWise
- **Architecture diagram:** [ADD FILE TO REPOSITORY OR SUBMISSION FORM]

Before submission, open each link in a private/incognito browser window to check that evaluators can access it.

## 8. Declaration

I declare that this is my individual work, developed for Problem 2 — CloudWise during the hackathon period, and that I can explain the code, architecture, calculations, and implementation.

**AI tools used:** ChatGPT, Claude.
