import { useCallback, useEffect, useState } from 'react'
import { testCasesApi } from '../api/testCasesApi'
import type { NotificationScenario } from '../types/notification'
import type { TestCase, TestCaseDraft, TestCaseUpdate } from '../types/testCase'
import { getTestCases } from '../utils/testCases'

/** Default test cases for a scenario, as the flat list the API stores. */
function buildDefaults(scenario: NotificationScenario): TestCaseDraft[] {
  return getTestCases(scenario).flatMap((group) =>
    group.points.map((title) => ({ category: group.title, title }))
  )
}

/**
 * Loads a scenario's test cases from the database. The first time a scenario is opened,
 * its default test cases are generated from the scenario's own data and stored.
 * Edits are applied on screen first and rolled back if the save fails.
 */
export function useTestCases(scenario: NotificationScenario) {
  const [testCases, setTestCases] = useState<TestCase[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const scenarioId = scenario.id

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    ;(async () => {
      try {
        const list = await testCasesApi.list(scenarioId)
        const rows = list.seeded ? list.testCases : await testCasesApi.seed(scenarioId, buildDefaults(scenario))
        if (!cancelled) setTestCases(rows)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load test cases')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // Only reload when another scenario is opened, not on every edit of the same one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId])

  /** Runs an API call, showing its error and reverting the screen if it fails. */
  const guarded = useCallback(async <T,>(action: () => Promise<T>, revert?: () => void): Promise<T | undefined> => {
    try {
      setError(null)
      return await action()
    } catch (err) {
      revert?.()
      setError(err instanceof Error ? err.message : 'Something went wrong')
      return undefined
    }
  }, [])

  const update = useCallback(
    async (id: string, changes: TestCaseUpdate) => {
      const before = testCases.find((t) => t.id === id)
      if (!before) return
      setTestCases((prev) => prev.map((t) => (t.id === id ? { ...t, ...changes } : t)))
      const saved = await guarded(
        () => testCasesApi.update(id, changes),
        () => setTestCases((prev) => prev.map((t) => (t.id === id ? before : t)))
      )
      if (saved) setTestCases((prev) => prev.map((t) => (t.id === id ? saved : t)))
    },
    [testCases, guarded]
  )

  const add = useCallback(
    async (draft: TestCaseDraft) => {
      const created = await guarded(() => testCasesApi.create(scenarioId, draft))
      if (created) setTestCases((prev) => [...prev, created])
      return created
    },
    [scenarioId, guarded]
  )

  const remove = useCallback(
    async (id: string) => {
      const before = testCases
      setTestCases((prev) => prev.filter((t) => t.id !== id))
      await guarded(() => testCasesApi.remove(id), () => setTestCases(before))
    },
    [testCases, guarded]
  )

  return { testCases, isLoading, error, update, add, remove }
}
