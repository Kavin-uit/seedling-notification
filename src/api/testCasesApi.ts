import type { TestCase, TestCaseDraft, TestCaseUpdate } from '../types/testCase'

const BASE_URL = '/api/test-cases'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  const isJson = res.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await res.json().catch(() => ({})) : {}
  if (!res.ok || !isJson) {
    // 404 / 405 / an HTML page instead of JSON means the server has no test-cases route (not deployed yet)
    if (!isJson || res.status === 404 || res.status === 405) {
      throw new Error('Test cases service is not available. Deploy the latest API and run the test_cases database migration.')
    }
    throw new Error(data.error || `Request failed with HTTP status ${res.status}`)
  }
  return data as T
}

export interface TestCaseList {
  testCases: TestCase[]
  /** True once the default test cases were generated for the scenario. */
  seeded: boolean
}

export const testCasesApi = {
  list(scenarioId: string): Promise<TestCaseList> {
    return request(`${BASE_URL}?scenarioId=${encodeURIComponent(scenarioId)}`)
  },

  async create(scenarioId: string, draft: TestCaseDraft): Promise<TestCase> {
    const data = await request<{ testCase: TestCase }>(BASE_URL, {
      method: 'POST',
      body: JSON.stringify({ scenarioId, ...draft }),
    })
    return data.testCase
  },

  /** Stores default test cases. With `replace` the scenario's list is reset to them. */
  async seed(scenarioId: string, testCases: TestCaseDraft[], replace = false): Promise<TestCase[]> {
    const data = await request<{ testCases: TestCase[] }>(`${BASE_URL}/seed`, {
      method: 'POST',
      body: JSON.stringify({ scenarioId, testCases, replace }),
    })
    return data.testCases
  },

  async update(id: string, changes: TestCaseUpdate): Promise<TestCase> {
    const data = await request<{ testCase: TestCase }>(`${BASE_URL}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(changes),
    })
    return data.testCase
  },

  async remove(id: string): Promise<void> {
    await request(`${BASE_URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}
