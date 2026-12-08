-- Test cases that QA runs against a notification scenario, with the result of each run.
CREATE TABLE IF NOT EXISTS test_cases (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  result TEXT NOT NULL DEFAULT 'NOT_RUN' CHECK (result IN ('NOT_RUN', 'PASSED', 'FAILED')),
  executed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_test_cases_scenario ON test_cases(scenario_id, position);

-- One row per scenario once its default test cases were generated, so a list the user
-- emptied on purpose is not generated again.
CREATE TABLE IF NOT EXISTS test_case_sets (
  scenario_id TEXT PRIMARY KEY,
  seeded_at TEXT NOT NULL
);
