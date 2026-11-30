import { useEffect, useState } from 'react'
import { useUserContext } from '../../shared/hooks/useUserContext.ts'
import { getSummaries } from '../api/getSummaries.ts'
import type { SummaryRecord } from '../types.ts'

type SummaryResult =
  | { status: 'loading' }
  | { status: 'success'; summaries: SummaryRecord[] }
  | { status: 'error' }

export function useSummaries() {
  const { token } = useUserContext()
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<{
    token: string
    attempt: number
    result: SummaryResult
  }>()

  useEffect(() => {
    if (!token) return

    const request = new AbortController()
    void getSummaries(token, request.signal).then(
      (summaries) => {
        if (!request.signal.aborted) {
          setSettled({ token, attempt, result: { status: 'success', summaries } })
        }
      },
      () => {
        if (!request.signal.aborted) {
          setSettled({ token, attempt, result: { status: 'error' } })
        }
      },
    )
    return () => request.abort()
  }, [token, attempt])

  const result: SummaryResult = settled?.token === token && settled.attempt === attempt
    ? settled.result
    : { status: 'loading' }

  return { result, retry: () => setAttempt((previous) => previous + 1) }
}
