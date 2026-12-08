import { Env, jsonResponse, mapDbRowToTestCase, TestCaseDbRow } from '../_types'

const MAX_TEXT_LENGTH = 500

export const onRequestOptions: PagesFunction<Env> = async () => {
  return jsonResponse({}, 200)
}

function cleanText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT_LENGTH) : fallback
}

function newId(): string {
  return `tc-${crypto.randomUUID()}`
}

// GET /api/test-cases?scenarioId=... - List a scenario's test cases, and whether its defaults were generated
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 database binding not found' }, 503)
  }

  const scenarioId = new URL(request.url).searchParams.get('scenarioId')
  if (!scenarioId) {
    return jsonResponse({ error: 'scenarioId query parameter is required' }, 400)
  }

  try {
    const [cases, set] = await env.DB.batch([
      env.DB.prepare('SELECT * FROM test_cases WHERE scenario_id = ? ORDER BY position, created_at').bind(scenarioId),
      env.DB.prepare('SELECT scenario_id FROM test_case_sets WHERE scenario_id = ?').bind(scenarioId),
    ])
    return jsonResponse({
      testCases: ((cases.results || []) as unknown as TestCaseDbRow[]).map(mapDbRowToTestCase),
      seeded: (set.results || []).length > 0,
    })
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Failed to query test cases' }, 500)
  }
}

// POST /api/test-cases - Add one test case to the end of a scenario's list
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 database binding not found' }, 503)
  }

  try {
    const body: any = await request.json()
    const scenarioId = cleanText(body.scenarioId)
    const title = cleanText(body.title)
    const category = cleanText(body.category, 'General') || 'General'
    if (!scenarioId || !title) {
      return jsonResponse({ error: 'scenarioId and title are required' }, 400)
    }

    const last = await env.DB.prepare('SELECT COALESCE(MAX(position), -1) AS last FROM test_cases WHERE scenario_id = ?')
      .bind(scenarioId)
      .first<{ last: number }>()

    const now = new Date().toISOString()
    const row: TestCaseDbRow = {
      id: newId(),
      scenario_id: scenarioId,
      category,
      title,
      position: (last?.last ?? -1) + 1,
      result: 'NOT_RUN',
      executed_at: null,
      created_at: now,
      updated_at: now,
    }

    await env.DB.prepare(
      `INSERT INTO test_cases (id, scenario_id, category, title, position, result, executed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(row.id, row.scenario_id, row.category, row.title, row.position, row.result, row.executed_at, row.created_at, row.updated_at)
      .run()

    return jsonResponse({ testCase: mapDbRowToTestCase(row) }, 201)
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Failed to create test case' }, 500)
  }
}
