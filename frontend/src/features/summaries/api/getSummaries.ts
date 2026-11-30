import { apiRequest } from '../../../shared/api/http.ts'
import type { SummaryRecord } from '../types.ts'

export async function getSummaries(token: string, signal: AbortSignal): Promise<SummaryRecord[]> {
  return apiRequest('AISummary', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
}
