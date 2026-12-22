import type { MissionReport } from '@/types/mission'
import type { FieldIssue } from './missionValidation'
import { validDay } from './missionReview.ts'

export const REPORT_KINDS = { finding: 'Finding', publication: 'Research publication', update: 'Agency update' }
export const MAX_REPORTS = 60

// Legacy links can use HTTP. New citations must use HTTPS.
export function externalUrl(value?: string | null, secure = false) {
  if (!value || value.length > 2048 || /\s/.test(value)) return ''
  try {
    const url = new URL(value)
    if (url.username || url.password) return ''
    return url.protocol === 'https:' || (!secure && url.protocol === 'http:') ? url.href : ''
  } catch { return '' }
}

export function parseReports(raw: unknown): MissionReport[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_REPORTS) return null
  const reports: MissionReport[] = []
  for (const item of raw) {
    if (!item || typeof item.kind !== 'string' || !Object.hasOwn(REPORT_KINDS, item.kind)
      || typeof item.title !== 'string' || typeof item.date !== 'string'
      || typeof item.url !== 'string' || typeof item.summary !== 'string') return null
    reports.push({ kind: item.kind, title: item.title.trim(), summary: item.summary.trim(), date: item.date, url: item.url.trim() })
  }
  return reports
}

export function validateReports(reports: MissionReport[], today = new Date().toISOString().slice(0, 10)) {
  const issues: FieldIssue[] = []
  if (reports.length > MAX_REPORTS) issues.push({ field: 'reports', level: 'error', message: `Use at most ${MAX_REPORTS} entries.` })
  reports.forEach((r, i) => {
    const error = (text: string) => issues.push({ field: 'reports', level: 'error', message: `Report ${i + 1} ${text}` })
    if (!r.title.trim() || r.title.length > 180) error('needs a title of 1–180 characters.')
    if (r.summary.length > 1200) error('must have a summary of at most 1,200 characters.')
    if (!validDay(r.date) || r.date > today) error('needs a publication date up to today (UTC).')
    if (!externalUrl(r.url.trim(), true)) error('needs an HTTPS source without credentials.')
  })
  return issues
}

export function publicReports(raw: unknown) {
  return (parseReports(raw) || []).filter(r => !validateReports([r]).length)
    .sort((a, b) => b.date.localeCompare(a.date))
}
