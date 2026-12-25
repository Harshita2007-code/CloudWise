-- ============================================================================
-- CloudWise migration 0001 — saved scenarios
-- ----------------------------------------------------------------------------
-- Applied by:  npm run db:migrate      (scripts/db-migrate.mjs)
-- Every statement here is idempotent (IF NOT EXISTS) so re-running is harmless,
-- but the runner also records applied versions in `schema_migrations` and skips
-- them, so each migration normally runs exactly once.
--
-- One row = one saved analysis (a SNAPSHOT):
--   * `workload`  the workload configuration that was submitted
--   * `inputs`    the complete analysis input bundle (workload + simulator
--                 settings, so the analysis can be reproduced exactly)
--   * `results`   the outcome: recommendation + cost comparison + elasticity
--                 simulation + metadata (rules version)
--
-- JSONB is used for the three payloads because their shape is owned by the
-- calculation engine, not the database. Two CHECK constraints keep them honest:
-- whatever is stored must be a JSON object, never an array or a scalar.
--
-- Money and traffic are ALSO copied into typed columns (monthly_cost,
-- peak_traffic). The list and compare views read only those, so they never have
-- to pull the full JSONB payloads.
-- ============================================================================

CREATE TABLE IF NOT EXISTS scenarios (
  -- Internal identity. UUID v4 so ids are unguessable and safe to expose.
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Public, shareable identifier. Random 32-char token, unique across the
  -- table, used by /scenarios/s/<share_id> and /api/scenarios/share/<share_id>.
  share_id        text          NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', ''),

  name            varchar(120)  NOT NULL,
  description     varchar(500),

  -- Snapshot payloads
  workload        jsonb         NOT NULL,
  inputs          jsonb         NOT NULL,
  results         jsonb         NOT NULL,

  -- Denormalised summary fields (kept in sync by the API on write)
  workload_name   text,
  service_model   text,
  deployment_model text,
  monthly_cost    numeric(12, 2),
  peak_traffic    numeric(10, 2),
  currency        char(3)       NOT NULL DEFAULT 'INR',

  created_at      timestamptz   NOT NULL DEFAULT now(),
  -- Bumped explicitly by the UPDATE statement in scenarioService (there is no
  -- trigger, so the API always sets it on every write).
  updated_at      timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT scenarios_name_not_blank
    CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT scenarios_workload_is_object
    CHECK (jsonb_typeof(workload) = 'object'),
  CONSTRAINT scenarios_inputs_is_object
    CHECK (jsonb_typeof(inputs) = 'object'),
  CONSTRAINT scenarios_results_is_object
    CHECK (jsonb_typeof(results) = 'object'),
  CONSTRAINT scenarios_cost_not_negative
    CHECK (monthly_cost IS NULL OR monthly_cost >= 0),
  CONSTRAINT scenarios_peak_not_negative
    CHECK (peak_traffic IS NULL OR peak_traffic >= 0),
  CONSTRAINT scenarios_currency_format
    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT scenarios_share_id_format
    CHECK (share_id ~ '^[A-Za-z0-9_-]{8,64}$')
);

-- The shareable identifier must be unique — this index is what makes lookups
-- by share id fast and guarantees no two scenarios collide.
CREATE UNIQUE INDEX IF NOT EXISTS scenarios_share_id_key
  ON scenarios (share_id);

-- The scenario library lists newest first.
CREATE INDEX IF NOT EXISTS scenarios_created_at_idx
  ON scenarios (created_at DESC);

-- Comparing / filtering by recommended service model.
CREATE INDEX IF NOT EXISTS scenarios_service_model_idx
  ON scenarios (service_model);

COMMENT ON TABLE  scenarios IS 'Saved CloudWise analyses (workload snapshot + computed results)';
COMMENT ON COLUMN scenarios.share_id IS 'Public token used in shareable URLs';
COMMENT ON COLUMN scenarios.inputs   IS 'Analysis inputs (workload + simulator settings) as submitted';
COMMENT ON COLUMN scenarios.results  IS 'Recommendation, cost comparison and elasticity results';
