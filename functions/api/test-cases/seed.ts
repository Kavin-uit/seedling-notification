import { Env, jsonResponse, mapDbRowToTestCase, TestCaseDbRow } from '../_types'

const MAX_TEXT_LENGTH = 500
const MAX_SEED_ITEMS = 200

export const onRequestOptions: PagesFunction<Env> = async () => {
  return jsonResponse({}, 200)
}

interface SeedItem {
  category?: unknown
  title?: unknown
}

function cleanText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT_LENGTH) : fallback
}

// POST /api/test-cases/seed - Store the default test cases for a scenario.
//   { scenarioId, testCases: [{ category, title }], replace?: boolean }
// Without `replace` it only seeds a scenario that was never seeded; with `replace` it resets the list.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 database binding not found' }, 503)
  }

  try {
    const body: any = await request.json()
    const scenarioId = cleanText(body.scenarioId)
    const replace = body.replace === true
    const items: SeedItem[] = Array.isArray(body.testCases) ? body.testCases.slice(0, MAX_SEED_ITEMS) : []
    if (!scenarioId) {
      return jsonResponse({ error: 'scenarioId is required' }, 400)
    }

    if (!replace) {
      const existing = await env.DB.prepare('SELECT scenario_id FROM test_case_sets WHERE scenario_id = ?')
        .bind(scenarioId)
        .first()
      if (existing) {
        // Another tab seeded first: hand back what is stored instead of creating duplicates
        const { results } = await env.DB.prepare('SELECT * FROM test_cases WHERE scenario_id = ? ORDER BY position, created_at')
          .bind(scenarioId)
          .all<TestCaseDbRow>()
        return jsonResponse({ testCases: (results || []).map(mapDbRowToTestCase), seeded: true })
      }
    }

    const now = new Date().toISOString()
    const rows: TestCaseDbRow[] = items
      .map((item, index) => ({
        id: `tc-${crypto.randomUUID()}`,
        scenario_id: scenarioId,
        category: cleanText(item.category, 'General') || 'General',
        title: cleanText(item.title),
        position: index,
        result: 'NOT_RUN' as const,
        executed_at: null,
        created_at: now,
        updated_at: now,
      }))
      .filter((row) => row.title)

    const statements = [
      ...(replace ? [env.DB.prepare('DELETE FROM test_cases WHERE scenario_id = ?').bind(scenarioId)] : []),
      env.DB.prepare('INSERT OR REPLACE INTO test_case_sets (scenario_id, seeded_at) VALUES (?, ?)').bind(scenarioId, now),
      ...rows.map((row) =>
        env.DB!.prepare(
          `INSERT INTO test_cases (id, scenario_id, category, title, position, result, executed_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(row.id, row.scenario_id, row.category, row.title, row.position, row.result, row.executed_at, row.created_at, row.updated_at)
      ),
    ]
    await env.DB.batch(statements)

    return jsonResponse({ testCases: rows.map(mapDbRowToTestCase), seeded: true }, 201)
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Failed to seed test cases' }, 500)
  }
}
