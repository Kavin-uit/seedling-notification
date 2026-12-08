import { Env, jsonResponse, mapDbRowToScenario, ScenarioDbRow } from './_types'

export const onRequestOptions: PagesFunction<Env> = async () => {
  return jsonResponse({}, 200)
}

// POST /api/init - Ensure D1 schema exists and re-seed the 20 default Governance & Contribution scenarios
export const onRequestPost: PagesFunction<Env> = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 database binding not found' }, 503)
  }

  try {
    // Create schema
    await env.DB.exec(`
      CREATE TABLE IF NOT EXISTS scenarios (
        id TEXT PRIMARY KEY,
        key TEXT NOT NULL,
        engine_category TEXT NOT NULL DEFAULT 'Governance',
        governance_event TEXT NOT NULL,
        trigger TEXT NOT NULL DEFAULT '',
        audience TEXT NOT NULL DEFAULT '',
        communication_objective TEXT NOT NULL DEFAULT '',
        desired_outcome TEXT NOT NULL DEFAULT '',
        push_subject TEXT NOT NULL DEFAULT '',
        push_body TEXT NOT NULL DEFAULT '',
        email_subject TEXT NOT NULL DEFAULT '',
        email_body TEXT NOT NULL DEFAULT '',
        in_app_experience TEXT NOT NULL DEFAULT '',
        cta TEXT NOT NULL DEFAULT '',
        comments TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'TO DO',
        priority TEXT NOT NULL DEFAULT 'Medium',
        environment TEXT NOT NULL DEFAULT 'STAGING',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_scenarios_engine ON scenarios(engine_category);
      CREATE INDEX IF NOT EXISTS idx_scenarios_status ON scenarios(status);

      CREATE TABLE IF NOT EXISTS scenario_attachments (
        id TEXT PRIMARY KEY,
        scenario_id TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        r2_key TEXT NOT NULL,
        public_url TEXT NOT NULL,
        tag TEXT DEFAULT 'screenshot',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_attachments_scenario_id ON scenario_attachments(scenario_id);

      CREATE TABLE IF NOT EXISTS production_notifications (
        id TEXT PRIMARY KEY,
        original_scenario_id TEXT DEFAULT '',
        key TEXT NOT NULL,
        engine_category TEXT NOT NULL DEFAULT 'Governance',
        governance_event TEXT NOT NULL,
        trigger TEXT NOT NULL DEFAULT '',
        audience TEXT NOT NULL DEFAULT '',
        communication_objective TEXT NOT NULL DEFAULT '',
        desired_outcome TEXT NOT NULL DEFAULT '',
        push_subject TEXT NOT NULL DEFAULT '',
        push_body TEXT NOT NULL DEFAULT '',
        email_subject TEXT NOT NULL DEFAULT '',
        email_body TEXT NOT NULL DEFAULT '',
        in_app_experience TEXT NOT NULL DEFAULT '',
        cta TEXT NOT NULL DEFAULT '',
        comments TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'READY FOR PROD',
        priority TEXT NOT NULL DEFAULT 'Medium',
        environment TEXT NOT NULL DEFAULT 'PROD',
        rule_id TEXT DEFAULT '',
        cloned_at TEXT NOT NULL DEFAULT (datetime('now')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_production_engine ON production_notifications(engine_category);
      CREATE INDEX IF NOT EXISTS idx_production_status ON production_notifications(status);
      CREATE INDEX IF NOT EXISTS idx_production_orig_scen ON production_notifications(original_scenario_id);

      CREATE TABLE IF NOT EXISTS test_cases (id TEXT PRIMARY KEY, scenario_id TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'General', title TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, result TEXT NOT NULL DEFAULT 'NOT_RUN' CHECK (result IN ('NOT_RUN', 'PASSED', 'FAILED')), executed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS idx_test_cases_scenario ON test_cases(scenario_id, position);
      CREATE TABLE IF NOT EXISTS test_case_sets (scenario_id TEXT PRIMARY KEY, seeded_at TEXT NOT NULL);
    `)

    try {
      await env.DB.exec(`ALTER TABLE scenarios ADD COLUMN comments TEXT DEFAULT ''`)
    } catch {
      // Column may already exist, safe to ignore
    }


    return jsonResponse({ success: true, message: 'D1 schema initialized successfully' })
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Failed to initialize D1 schema' }, 500)
  }
}
