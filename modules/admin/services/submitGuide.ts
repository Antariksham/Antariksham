import type { GuideRecord } from './guideWorkflow'

export async function submitGuide(body: object): Promise<GuideRecord[]> {
  const response = await fetch('/api/admin/mission-guides', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not save this guide.')
  return result.rows
}
