import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { NotificationScenario } from '../../types/notification'
import {
  TEST_CASE_RESULTS,
  TEST_CASE_RESULT_LABEL,
  type TestCase,
  type TestCaseResult,
} from '../../types/testCase'
import { useTestCases } from '../../hooks/useTestCases'
import { ClipboardCheck, X, Plus, Loader2, Pencil, Trash2, Check } from 'lucide-react'

type EditableField = 'category' | 'title'

interface EditingCell {
  id: string // a test case id, or NEW_ROW_ID for the blank row at the bottom
  field: EditableField
}

const NEW_ROW_ID = '__new__'

// Spreadsheet look: green header, grey gutter, thin grid lines
const GRID = 'border-r border-b border-[#D0D7DE]'
const HEADER_GREEN = 'bg-[#3F6B3A]'
const RESULT_CELL: Record<TestCaseResult, string> = {
  NOT_RUN: 'bg-white text-[#6B778C]',
  PASSED: 'bg-[#C6EFCE] text-[#006100]',
  FAILED: 'bg-[#FFC7CE] text-[#9C0006]',
}

/** Column letter for a zero-based index: 0 -> A, 1 -> B ... */
function columnLetter(index: number): string {
  return String.fromCharCode(65 + index)
}

interface TestCasesModalProps {
  scenario: NotificationScenario
  onClose: () => void
}

export const TestCasesModal: React.FC<TestCasesModalProps> = ({ scenario, onClose }) => {
  const { testCases, isLoading, error, update, add, remove } = useTestCases(scenario)
  const [editing, setEditing] = useState<EditingCell | null>(null)
  const [draft, setDraft] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const newRowRef = useRef<HTMLDivElement>(null)

  // Categories already in use, offered while typing a category
  const categories = useMemo(() => Array.from(new Set(testCases.map((t) => t.category))), [testCases])
  const lastCategory = testCases[testCases.length - 1]?.category ?? 'General'

  // Keep the cell being typed in visible after "Add Test Case"
  useEffect(() => {
    if (editing?.id === NEW_ROW_ID) newRowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [editing])

  const startEdit = (id: string, field: EditableField, current: string) => {
    setSelectedId(id)
    setEditing({ id, field })
    setDraft(current)
  }

  const cancelEdit = () => setEditing(null)

  const commitEdit = async () => {
    if (!editing) return
    const value = draft.trim()
    const { id, field } = editing
    setEditing(null)
    if (id === NEW_ROW_ID) {
      if (field === 'title' && value) await add({ category: lastCategory, title: value })
      return
    }
    const row = testCases.find((t) => t.id === id)
    // An empty test scenario is not saved; an empty category falls back to General
    if (!row || (field === 'title' && !value)) return
    const next = field === 'category' ? value || 'General' : value
    if (next !== row[field]) await update(id, { [field]: next })
  }

  const handleDelete = (row: TestCase) => {
    if (!window.confirm(`Delete test case ${row.title}?`)) return
    remove(row.id)
  }

  const renderTextCell = (row: TestCase, field: EditableField) => {
    const isEditing = editing?.id === row.id && editing.field === field
    const isSelected = selectedId === row.id
    return (
      <div
        className={`relative ${GRID} ${isSelected && !isEditing ? 'outline outline-2 -outline-offset-2 outline-[#1E7B34]' : ''}`}
        onClick={() => setSelectedId(row.id)}
        onDoubleClick={() => startEdit(row.id, field, row[field])}
      >
        {isEditing ? (
          <input
            autoFocus
            list={field === 'category' ? 'test-case-categories' : undefined}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit()
              if (e.key === 'Escape') {
                e.stopPropagation()
                cancelEdit()
              }
            }}
            className="w-full h-full min-h-[26px] px-1.5 text-[13px] text-[#1F2328] bg-white outline outline-2 -outline-offset-2 outline-[#1E7B34]"
          />
        ) : (
          <div
            className={`px-1.5 py-[3px] min-h-[26px] text-[13px] leading-snug text-[#1F2328] select-text cursor-cell break-words ${
              field === 'category' ? '' : 'whitespace-pre-wrap'
            }`}
          >
            {row[field]}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-2 sm:p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity"
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
    >
      <div
        className="bg-white rounded-xl shadow-[0_20px_60px_-15px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)] border border-[#DFE1E6] w-full max-w-[1040px] max-h-[92vh] sm:max-h-[94vh] flex flex-col overflow-hidden transition-all duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-[#EBECF0] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck className="w-4 h-4 text-[#0052CC] shrink-0" />
            <h2 className="text-sm sm:text-base md:text-lg font-bold text-[#172B4D] tracking-tight truncate">
              Test Cases
              <span className="font-medium text-[#6B778C]"> · {scenario.governanceEvent}</span>
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => startEdit(NEW_ROW_ID, 'title', '')}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-[#0052CC] hover:bg-[#0747A6] border border-[#0052CC] rounded-[3px] cursor-pointer disabled:opacity-40"
              title="Add a new test case"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Test Case</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded border border-[#DFE1E6] bg-white flex items-center justify-center text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] transition cursor-pointer shadow-2xs ml-1"
              title="Close (Esc)"
              aria-label="Close test cases"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="px-5 py-2 text-xs font-medium text-[#BF2600] bg-[#FFEBE6] border-b border-[#FFBDAD] shrink-0">
            {error}
          </div>
        )}

        {/* Sheet */}
        <div className="flex-1 overflow-auto overscroll-contain bg-white">
          {isLoading ? (
            <div className="h-48 flex items-center justify-center gap-2 text-sm text-[#6B778C]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading test cases...
            </div>
          ) : (
            <div
              className="grid min-w-[640px] font-sans border-l border-t border-[#D0D7DE]"
              style={{ gridTemplateColumns: '44px 150px minmax(280px,1fr) 120px 76px' }}
            >
              {/* Column letters */}
              <div className={`${GRID} bg-[#F1F3F4] h-[22px]`} />
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`${GRID} bg-[#F1F3F4] h-[22px] flex items-center justify-center text-[11px] text-[#5F6368]`}
                >
                  {columnLetter(i)}
                </div>
              ))}

              {/* Header row */}
              <div className={`${GRID} bg-[#F1F3F4] flex items-center justify-center text-[11px] text-[#5F6368]`}>1</div>
              {['Category', 'Test Scenario', 'Status', 'Actions'].map((title) => (
                <div
                  key={title}
                  className={`${GRID} ${HEADER_GREEN} px-1.5 py-1 text-[13px] font-bold text-white flex items-center justify-center`}
                >
                  {title}
                </div>
              ))}

              {/* Test case rows */}
              {testCases.map((row, index) => {
                const isSelected = selectedId === row.id
                return (
                  <React.Fragment key={row.id}>
                    <div
                      className={`${GRID} flex items-center justify-center text-[11px] ${
                        isSelected ? 'bg-[#D3E3FD] text-[#1F2328] font-semibold' : 'bg-[#F1F3F4] text-[#5F6368]'
                      }`}
                      onClick={() => setSelectedId(row.id)}
                    >
                      {index + 2}
                    </div>
                    {renderTextCell(row, 'category')}
                    {renderTextCell(row, 'title')}
                    <div className={`${GRID} ${RESULT_CELL[row.result]}`}>
                      <select
                        value={row.result}
                        onChange={(e) => update(row.id, { result: e.target.value as TestCaseResult })}
                        onFocus={() => setSelectedId(row.id)}
                        className="w-full h-full min-h-[26px] px-1.5 text-[13px] font-semibold bg-transparent appearance-none cursor-pointer outline-none focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-[#1E7B34]"
                        aria-label={`Status of row ${index + 2}`}
                      >
                        {TEST_CASE_RESULTS.map((result) => (
                          <option key={result} value={result} className="bg-white text-[#1F2328]">
                            {TEST_CASE_RESULT_LABEL[result]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={`${GRID} flex items-center justify-center gap-0.5 bg-white`}>
                      {editing?.id === row.id ? (
                        <>
                          {/* onMouseDown + preventDefault: act before the cell input loses focus */}
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              commitEdit()
                            }}
                            className="p-1 rounded text-[#1E7B34] hover:bg-[#C6EFCE] cursor-pointer"
                            title="Save (Enter)"
                            aria-label={`Save row ${index + 2}`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              cancelEdit()
                            }}
                            className="p-1 rounded text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
                            title="Cancel (Esc)"
                            aria-label={`Cancel editing row ${index + 2}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(row.id, 'title', row.title)}
                            className="p-1 rounded text-[#5F6368] hover:text-[#0052CC] hover:bg-[#D3E3FD] cursor-pointer"
                            title="Edit"
                            aria-label={`Edit row ${index + 2}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
                            className="p-1 rounded text-[#5F6368] hover:text-[#9C0006] hover:bg-[#FFC7CE] cursor-pointer"
                            title="Delete"
                            aria-label={`Delete row ${index + 2}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </React.Fragment>
                )
              })}

              {/* Blank row: type a test scenario and press Enter to add it */}
              <div className={`${GRID} bg-[#F1F3F4] flex items-center justify-center text-[11px] text-[#5F6368]`}>
                {testCases.length + 2}
              </div>
              <div className={`${GRID} px-1.5 py-[3px] text-[13px] text-[#9AA0A6] min-h-[26px]`}>{lastCategory}</div>
              <div
                ref={newRowRef}
                className={`relative ${GRID}`}
                onClick={() => startEdit(NEW_ROW_ID, 'title', '')}
              >
                {editing?.id === NEW_ROW_ID ? (
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit()
                      if (e.key === 'Escape') {
                        e.stopPropagation()
                        cancelEdit()
                      }
                    }}
                    placeholder="Type a test scenario and press Enter"
                    className="w-full h-full min-h-[26px] px-1.5 text-[13px] text-[#1F2328] bg-white outline outline-2 -outline-offset-2 outline-[#1E7B34]"
                  />
                ) : (
                  <div className="px-1.5 py-[3px] min-h-[26px] text-[13px] text-[#9AA0A6] cursor-cell">
                    Click to add a test case
                  </div>
                )}
              </div>
              <div className={`${GRID} bg-white`} />
              <div className={`${GRID} bg-white`} />
            </div>
          )}
          <datalist id="test-case-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
    </div>
  )
}
