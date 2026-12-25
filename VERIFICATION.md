# CloudWise — End-to-End Integration & Functional Verification Report

**Scope of this report:** verification only. No feature was rebuilt, no calculation was replaced
with dummy data, no unrelated feature was added. Three real defects were found and fixed (listed
in §5). Everything below was executed against the production build with the real API, real SQL
and a real headless browser — **except the Neon cloud connection, which could not be tested from
this environment** (§6 says so plainly).

Date: 2026-12-25 · Next.js 15.5.31 · `npm run build` ✓ · `npm run lint` ✓ (0 warnings, 0 errors)

---

## 1. Final report table

| Feature | Status | Remaining issue |
| --- | --- | --- |
| **Workload form** | ✅ Working and verified | Starts blank (deliberately — no fake demo data). Every field validated; 40 inline error messages appear and **no API call is fired** on an invalid form. Choosing the *Manual* traffic template empties the 24 hour cells, so the user must type 24 values before calculating — correct, but abrupt. |
| **Recommendations** | ✅ Working and verified | Deterministic rule engine (S1–S4 service, D1–D4 deployment). 36 combinations swept; Community Cloud is **never** auto-recommended (0/36). Rules are application-level interpretations of the ABES decision tables, not official formulas — documented in `/how-it-works`. |
| **Cost comparison** | ✅ Working and verified | All five options reproduce hand-computed numbers to the paisa, including the two formula bugs fixed here. Declared average/peak values are compared with the calculated average/peak of the submitted 24-hour curve; mismatches are warned about without changing either value. Both costing and elasticity use that curve. PaaS sizing uses the shared 70% target utilization (150 raw req/s → 105 usable req/s per instance). |
| **Elasticity** | ✅ Working and verified | Constant, increasing, spike, decreasing, zero-traffic, minimum-instance, 1-hour-delay and 0/2-hour custom delay all match hand computation. SLA breaches are always reported (never hidden) and savings are computed from the simulated capacity only. The instance-type selector affects the elasticity simulation only; the cost section always prices the smallest VM size that fits the peak — a deliberate design, but it can look inconsistent if you compare the two sections side by side. |
| **Saved scenarios** | ✅ Working and verified | Save → list → open → rename → restore → delete, all driven through the real UI. The saved snapshot restores the **original workload and results** (verified field-by-field, including the curve). No mock success anywhere. Requires `DATABASE_URL`; without it the API returns an honest 503 and the UI says storage is not configured. |
| **Scenario comparison** | ✅ Working and verified | 2–4 saved scenarios side by side via `?ids=a,b`; both scenarios' names and their quoted cheapest totals appear on the page. Comparing more than 4 is refused by validation. |
| **Shareable URLs** | ✅ Working and verified | `/scenarios/s/<32-hex-token>` returns 200 and shows the snapshot read-only — no Rename/Delete controls for a visitor (`owner actions present: 0`). Anyone holding a scenario **id** (not the share token) can also open it; there is no authentication in the project, so access control = "unguessable URL". |
| **API endpoints** | ✅ Working and verified | `GET /health` ≡ `GET /api/health` (byte-identical), `POST /api/estimate` is the canonical estimate endpoint, `/api/cost-estimate` is a **re-export alias** (one implementation), every POST route accepts nested **and** flat bodies with identical results, GET on POST-only routes → 405, invalid input → 400 with field errors. |
| **Database** | ⚠️ Partially verified — **Neon itself was never contacted** | The full CRUD + share + compare lifecycle was exercised against real PostgreSQL running locally (PGlite behind a hand-written Neon HTTP-protocol bridge) using the real `@neondatabase/serverless` driver and parameterised SQL. That proves the SQL, the schema and the driver path — it does **not** prove Neon networking, TLS or credentials, because this environment has no outbound database access and no Neon account. Run `npm run db:migrate && npm run db-check` with a real `DATABASE_URL` before relying on it. |
| **Production build** | ✅ Working and verified | `npm run build` compiles clean, `npm run lint` is clean, `npm start` serves 6/6 pages at 200 with **0** console errors, **0** failed requests and **0** horizontal overflow at 1440×900 and 375×812. One caveat: the deployment target (Vercel) was not exercised — only a local production server. |

---

## 2. What was actually executed (not merely inspected)

| Check | Result |
| --- | --- |
| Independent re-implementation of the pricing model (plain Python, HTTP only, no project code imported) | **430 checks, 0 failed** |
| `npm test` (routes, workspace, rules, validation, mandatory endpoints) | **64 passed, 0 failed** |
| `npm run test:calc` (hand-computed cost + elasticity maths) | **70 passed, 0 failed** |
| `npm run test:scenarios` (real SQL CRUD lifecycle) | **56 passed, 0 failed, 1 skipped** (the skip is the "no database configured" branch) |
| Headless-browser crawl, 6 pages × 2 viewports | 0 console errors, 0 page errors, 0 failed requests, 0 px overflow, mobile menu opens with all 5 links |
| Headless-browser UI end-to-end run (fill → calculate → edit → recalculate → save → list → open → share → rename → restore → compare → delete) | all 8 flows pass, **0** console/page errors |
| Mobile (375×812) workspace run | form filled, calculated, all four sections rendered at 351 px wide, in-page section nav works, 0 px overflow, 0 errors |
| Invalid empty form | no request fired, one alert + 40 field messages |

### Hand-checked numbers (canonical workload: 100 req/s · 1 000 users · 100 GB · 200 GB)

| Option | Hand computation | Verified |
| --- | --- | --- |
| On-demand IaaS | `24 h × 1 instance × ₹4 × 30` + 200 + 1 000 | ₹6,960 |
| Reserved IaaS | `1 × ₹4 × 0.60 × 720` + 200 + 1 000 | **₹4,656 (cheapest)** |
| PaaS | `ceil(100/105)=1 × ₹6 × 24 × 30` + 200 + 1 000 | ₹5,520 |
| SaaS | `1 000 × ₹150` | ₹1,51,200 |
| On-premise | `1 × (2,40,000 ÷ 36 + 3,000)` + 200 + 1 000 | ₹10,866.67 |

Savings between cheapest and most expensive: **₹1,46,544 (96.92 %)**.

### Hand-checked elasticity (IaaS Small, ₹4/h, 70 req/s per instance)

| Curve | Breaches | Elastic | Fixed | Saved |
| --- | --- | --- | --- | --- |
| Constant 60 req/s | 0 | ₹96 | ₹96 | ₹0 |
| Rising 10 → 240 req/s, 1 h delay | 3 (07:00, 14:00, 21:00) | ₹204 | ₹384 | ₹180 (46.88 %) |
| Same curve, **0 h** delay | 0 | ₹216 (fleet grows same hour) | ₹384 | ₹168 |
| Same curve, 2 h delay | 6 | ₹200 | ₹384 | ₹184 |
| Spike 50/500/50 | 1 (10:00, 500 vs 70, short 430) | ₹124 | ₹768 | ₹644 (83.85 %) |
| 240 → 10 req/s | 1 (00:00) | ₹216 | ₹384 | ₹168 |
| All zeros | 0 | ₹96 (minimum 1 instance) | ₹96 | ₹0 |

---

## 3. Workspace propagation (one input → every dependent result)

Through the browser: editing three afternoon hours of the traffic curve from 58 to 300 req/s and
recalculating moved **every** dependent section in the same pass:

| | before | after |
| --- | --- | --- |
| Cheapest option shown in the cost section | Reserved IaaS ₹4,728.00 | PaaS ₹8,400.00 |
| SLA verdict in the elasticity section | "No SLA breaches" | "1 SLA breach hour" |
| Elastic 24 h cost | ₹96 | ₹144 |

Editing only user count re-prices SaaS (₹9,00,000 → ₹18,00,000) while leaving VM-based options
alone — which is arithmetically correct, not a stale card. A stale-results banner ("Inputs
changed…") appears between the edit and the recalculation and the Save button is disabled until
the results match the inputs.

---

## 4. Defects found and fixed during this verification

1. **On-premise paise drift** — the per-unit monthly figure was rounded *before* being multiplied,
   so 2 units gave ₹19,333.34 instead of ₹19,333.33. Now multiplied exactly and rounded once.
2. **Zero-hour scale-up delay never grew the fleet** — the simulator reported breaches that the
   delay setting says cannot happen and claimed savings that ignored the capacity it provisioned.
   Now a `0` delay is honoured literally. Guarded by `npm run test:calc` §10.
3. **React hydration error #418 on `/dashboard`** — a Bootstrap `<Spinner>` (renders a `<div>`)
   nested inside a `<p>`. Browsers silently close the paragraph, so server and client HTML
   diverged. Wrappers are now `<div>`, verified with an HTML parser on all 6 pages.
4. **Inconsistent API body shape** — `/api/recommend` and `/api/simulate` rejected nested
   `{workload:{…}}` bodies while `/api/analyze` and `/api/estimate` required them. All routes now
   go through one helper (`src/lib/payload.js`); nested and flat bodies return identical data.

---

## 5. Behaviours worth knowing (not defects)

- The form starts empty on purpose — no invented demo workload.
- `osControl`/`campusRestriction: "unsure"` is only accepted through `nonRestrictedOutside`
  (deployment rule D4); the plain `campusRestriction: "unsure"` value is rejected by
  `/api/analyze` as invalid input.
- `/api/analyze` derives traffic from the curve; submitting an `avgRps`/`peakRps` pair that
  contradicts the curve is a 400, not a silent correction.
- Old routes (`/workload`, `/recommendations`, `/cost-comparison`, `/elasticity`,
  `/how-we-decide`) 308-redirect into `/workspace#…` and `/how-it-works` — no duplicate pages.

---

## 6. Honest limitations

1. **Neon was never contacted.** No Neon account, no credentials, and no outbound database access
   in this sandbox. The database column in §1 reflects real SQL against a local PostgreSQL
   instance speaking the Neon serverless HTTP protocol — it is **not** a Neon connection test.
2. **Vercel was not exercised.** The build is deployment-shaped and env-var documentation is in
   the README, but no real deploy was performed.
3. **No authentication.** Scenario ids and share tokens are the only access control.
4. **Optional AI integration is not configured** and is not required by any calculation; the app
   degrades gracefully without it.
5. **Time-dependent values** (`generatedAt`, scenario timestamps) change between identical calls —
   every comparison in this report normalises them.
