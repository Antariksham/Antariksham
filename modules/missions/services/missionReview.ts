import type { MissionReview, MissionStatus, ReviewState } from '@/types/mission'
import type { FieldIssue } from './missionValidation'

export const SCHEDULES = {
  unspecified: 'Unassessed',
  confirmed: 'Confirmed date',
  estimated: 'Estimated date',
  month: 'Target month',
  year: 'Target year',
  tbd: 'To be determined',
} as const

export const REVIEW_LABELS = {
  pending: 'Awaiting review', reviewed: 'Reviewed', due: 'Review due',
}
export const MAX_SOURCES = 20

export function emptyReview(): MissionReview {
  return { sources: [], reviewedOn: '', nextReviewOn: '', schedule: 'unspecified', target: '' }
}

export function invalidateReview(r: MissionReview): MissionReview {
  if (!r.reviewedOn && !r.nextReviewOn) return r
  return {
    ...r, reviewedOn: '', nextReviewOn: '',
    schedule: r.schedule === 'confirmed' ? 'unspecified' : r.schedule,
  }
}

export function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().slice(0, 10) === day
}

// Supabase returns launch_date as a timestamp on the existing installation.
// Only the calendar portion belongs in the date input. Time comes from launch.time.
export function launchDay(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  if (validDay(raw)) return raw
  if (!/^\d{4}-\d{2}-\d{2}T/.test(raw) || !validDay(raw.slice(0, 10)) || !Number.isFinite(Date.parse(raw))) return ''
  return raw.slice(0, 10)
}

function sourceKey(url: string) {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' || u.username || u.password || /\s/.test(url) || url.length > 2048) return ''
    u.hash = ''
    return u.href
  } catch { return '' }
}

// Parse the object shape before validation. Never coerce a string into a primary-source flag.
export function parseReview(raw: unknown): MissionReview | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as MissionReview
  if (typeof r.schedule !== 'string' || !Object.hasOwn(SCHEDULES, r.schedule)
    || typeof r.target !== 'string' || typeof r.reviewedOn !== 'string' || typeof r.nextReviewOn !== 'string'
    || !Array.isArray(r.sources) || r.sources.length > MAX_SOURCES
    || r.sources.some(s => !s || typeof s.title !== 'string' || typeof s.url !== 'string' || typeof s.primary !== 'boolean')) return null
  return {
    schedule: r.schedule, target: r.target.trim(), reviewedOn: r.reviewedOn, nextReviewOn: r.nextReviewOn,
    sources: r.sources.map(s => ({ title: s.title.trim(), url: s.url.trim(), primary: s.primary })),
  }
}

export function validateReview(r: MissionReview, date: string, today = new Date().toISOString().slice(0, 10)) {
  const issues: FieldIssue[] = []
  const error = (message: string) => issues.push({ field: 'review', level: 'error', message })
  const seen = new Set<string>()
  if (r.sources.length > MAX_SOURCES) error('Use at most 20 sources.')
  r.sources.forEach((s, i) => {
    const key = sourceKey(s.url.trim())
    if (!s.title.trim() || s.title.length > 160) error(`Source ${i + 1} needs a title of 1–160 characters.`)
    if (!key) error(`Source ${i + 1} needs an HTTPS URL without credentials.`)
    else if (seen.has(key)) error(`Source ${i + 1} duplicates an earlier link.`)
    seen.add(key)
  })
  if (r.reviewedOn || r.nextReviewOn) {
    if (!validDay(r.reviewedOn) || r.reviewedOn > today) error('Enter a valid review date up to today (UTC).')
    if (!validDay(r.nextReviewOn) || r.nextReviewOn <= r.reviewedOn) error('Next review must be after the review date.')
    if (!r.sources.some(s => s.primary)) error('A completed review requires a primary source.')
  }
  if (r.schedule === 'confirmed' || r.schedule === 'estimated') {
    if (!validDay(date)) error('Enter a full launch date for this schedule.')
  }
  if (r.schedule === 'confirmed' && !r.reviewedOn) error('Review the mission before confirming a date.')
  if (['month', 'year', 'tbd'].includes(r.schedule) && date) error('Clear the exact launch date for an uncertain schedule.')
  if (r.schedule === 'month' ? !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.target)
    : r.schedule === 'year' ? !/^\d{4}$/.test(r.target) : !!r.target) error('Enter a target matching the schedule precision.')
  return issues
}

// Treat legacy and malformed blobs as unreviewed. Never render invalid stored links.
export function readReview(raw: unknown, date: string, today = new Date().toISOString().slice(0, 10)) {
  const review = parseReview(raw)
  if (!review || validateReview(review, date, today).length) return emptyReview()
  return review
}

export function reviewState(r: MissionReview, today = new Date().toISOString().slice(0, 10)): ReviewState {
  if (!r.reviewedOn) return 'pending'
  return today >= r.nextReviewOn ? 'due' : 'reviewed'
}

export function scheduleLabel(r: MissionReview, date: string, status: MissionStatus, state: ReviewState) {
  const planned = status === 'upcoming' || status === 'in-development'
  if (r.schedule === 'tbd') return 'TBD'
  if (r.schedule === 'year') return 'Target ' + r.target
  if (r.schedule === 'month') return 'Target ' + new Date(r.target + '-01').toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', timeZone: 'UTC',
  })
  if (!validDay(date)) return planned ? 'TBD' : ''
  const day = new Date(date).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })
  if (r.schedule === 'estimated') return 'Estimated · ' + day
  if (r.schedule === 'confirmed' && state === 'reviewed') return 'Confirmed · ' + day
  return planned || r.schedule === 'confirmed' ? 'Unconfirmed · ' + day : day
}

export function preciseLaunch(r: MissionReview, status: MissionStatus, state: ReviewState) {
  if (r.schedule === 'confirmed') return state === 'reviewed'
  return r.schedule === 'unspecified' && ['active', 'completed', 'failed'].includes(status)
}
