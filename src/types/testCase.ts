export type TestCaseResult = 'NOT_RUN' | 'PASSED' | 'FAILED'

export interface TestCase {
  id: string
  scenarioId: string
  category: string
  title: string
  position: number
  result: TestCaseResult
  executedAt: string | null
  createdAt: string
  updatedAt: string
}

/** Fields a user can change on an existing test case. */
export type TestCaseUpdate = Partial<Pick<TestCase, 'category' | 'title' | 'result'>>

/** A default test case before it is stored. */
export interface TestCaseDraft {
  category: string
  title: string
}

export const TEST_CASE_RESULTS: readonly TestCaseResult[] = ['NOT_RUN', 'PASSED', 'FAILED']

export const TEST_CASE_RESULT_LABEL: Record<TestCaseResult, string> = {
  NOT_RUN: 'Not run',
  PASSED: 'Passed',
  FAILED: 'Failed',
}
