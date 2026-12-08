import { Env, jsonResponse, mapDbRowToTestCase, TEST_CASE_RESULTS, TestCaseDbRow, TestCaseResult } from '../_types'

const MAX_TEXT_LENGTH = 500

export const onRequestOptions: PagesFunction<Env> = async () => {
  return jsonResponse({}, 200)
}

// PUT /api/test-cases/:id - Edit the category / title and/or set the result
export const onRequestPut: PagesFunction<Env, 'id'> = async ({ params, request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 database binding not found' }, 503)
  }

  const id = params.id as string
  if (!id) {
    return jsonResponse({ error: 'Test case ID is required' }, 400)
  }

  try {
    const body: any = await request.json()
    const current = await env.DB.prepare('SELECT * FROM test_cases WHERE id = ?').bind(id).first<TestCaseDbRow>()
    if (!current) {
      return jsonResponse({ error: `Test case ${id} not found` }, 404)
    }

    const title = body.title === undefined ? current.title : String(body.title).trim().slice(0, MAX_TEXT_LENGTH)
    const category =
      body.category === undefined ? current.category : String(body.category).trim().slice(0, MAX_TEXT_LENGTH) || 'General'
    if (!title) {
      return jsonResponse({ error: 'title cannot be empty' }, 400)
    }

    let result: TestCaseResult = current.result
    let executedAt = current.executed_at
    if (body.result !== undefined) {
      if (!TEST_CASE_RESULTS.includes(body.result)) {
        return jsonResponse({ error: `result must be one of ${TEST_CASE_RESULTS.join(', ')}` }, 400)
      }
      result = body.result
      executedAt = result === 'NOT_RUN' ? null : new Date().toISOString()
    }

    const updated: TestCaseDbRow = {
      ...current,
      title,
      category,
      result,
      executed_at: executedAt,
      updated_at: new Date().toISOString(),
    }

    await env.DB.prepare(
      'UPDATE test_cases SET category = ?, title = ?, result = ?, executed_at = ?, updated_at = ? WHERE id = ?'
    )
      .bind(updated.category, updated.title, updated.result, updated.executed_at, updated.updated_at, id)
      .run()

    return jsonResponse({ testCase: mapDbRowToTestCase(updated) })
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Failed to update test case' }, 500)
  }
}

// DELETE /api/test-cases/:id
export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ params, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 database binding not found' }, 503)
  }

  const id = params.id as string
  if (!id) {
    return jsonResponse({ error: 'Test case ID is required' }, 400)
  }

  try {
    const { meta } = await env.DB.prepare('DELETE FROM test_cases WHERE id = ?').bind(id).run()
    if (!meta.changes) {
      return jsonResponse({ error: `Test case ${id} not found` }, 404)
    }
    return jsonResponse({ success: true, id })
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Failed to delete test case' }, 500)
  }
}
