/**
 * Pure helpers for Improved Launch Information (Phase 1, Feature 6).
 *
 * DOM-free + dependency-free, shared by the editor, API, services and
 * `node:test`. Owns the launch shape, normalisation, the countdown target and
 * (co-located) validation. `datetime-local` values are compared as strings —
 * their zero-padded ISO form sorts chronologically — so the logical
 * date-ordering checks need no fragile Date maths.
 */
import type { MissionLaunch, LaunchSuccess } from '@/types/mission'
import type { FieldIssue } from './missionValidation'

export const LAUNCH_SUCCESS_OPTIONS: { value: LaunchSuccess; label: string; color: string }[] = [
  { value: 'unknown', label: 'Not launched / Unknown', color: 'rgba(var(--ink),0.5)' },
  { value: 'success', label: 'Success',                 color: 'var(--green)' },
  { value: 'partial', label: 'Partial',                 color: 'var(--gold)' },
  { value: 'failure', label: 'Failure',                 color: 'var(--red)' },
]

export function launchSuccessMeta(v: string): { label: string; color: string } {
  return LAUNCH_SUCCESS_OPTIONS.find(o => o.value === v) || LAUNCH_SUCCESS_OPTIONS[0]
}

/** Keys of the scalar (string) launch fields (excludes success + countdown). */
export type LaunchTextKey = Exclude<keyof MissionLaunch, 'success' | 'countdown'>

/** Scalar (string) launch fields. */
export const LAUNCH_TEXT_FIELDS: LaunchTextKey[] = [
  'time', 'windowStart', 'windowEnd', 'site', 'pad', 'provider', 'rocket',
  'country', 'missionNumber', 'livestreamUrl',
]

const SUCCESS_VALUES = new Set<LaunchSuccess>(['unknown', 'success', 'partial', 'failure'])

export function emptyLaunch(): MissionLaunch {
  return {
    time: '', windowStart: '', windowEnd: '', site: '', pad: '', provider: '',
    rocket: '', country: '', missionNumber: '', success: 'unknown',
    livestreamUrl: '', countdown: false,
  }
}

/** Coerce an untrusted raw value into a complete `MissionLaunch`. */
export function normalizeLaunch(raw: unknown): MissionLaunch {
  const base = emptyLaunch()
  if (!raw || typeof raw !== 'object') return base
  const obj = raw as Record<string, unknown>
  for (const field of LAUNCH_TEXT_FIELDS) {
    const v = obj[field]
    if (typeof v === 'string') base[field] = v.trim()
  }
  if (SUCCESS_VALUES.has(obj.success as LaunchSuccess)) base.success = obj.success as LaunchSuccess
  base.countdown = Boolean(obj.countdown)
  return base
}

/** Read the launch section out of a `details` blob (tolerant). */
export function launchFromDetails(details: unknown): MissionLaunch {
  if (!details || typeof details !== 'object') return emptyLaunch()
  return normalizeLaunch((details as Record<string, unknown>).launch)
}

/** True when every launch field is at its default (nothing to store). */
export function isLaunchEmpty(l: MissionLaunch): boolean {
  return LAUNCH_TEXT_FIELDS.every(f => !l[f]) && l.success === 'unknown' && !l.countdown
}

// A window opening is not a liftoff. Only count down to an explicit instant.
// Unzoned legacy values remain available for display and editorial review.
export function launchTargetTimestamp(launchDate: string, launch: MissionLaunch): number | null {
  const day = launchDate.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const midnight = Date.parse(day + 'T00:00:00Z')
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== day) return null

  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\s*(UTC|GMT|Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/i.exec(launch.time.trim())
  if (!match) return null
  const [, hours, minutes, seconds = '00', zone] = match
  const offset = /^[+-]/.test(zone) ? zone : 'Z'
  return Date.parse(day + 'T' + hours.padStart(2, '0') + ':' + minutes + ':' + seconds + offset)
}

// ── Validation ───────────────────────────────────────────────────────

function isHttpUrl(value: string): boolean {
  const v = (value || '').trim()
  if (!v) return true
  try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false }
}

/** Validate launch info + logical date ordering (needs the base launch date). */
export function validateLaunch(launch: MissionLaunch, launchDate: string): FieldIssue[] {
  const issues: FieldIssue[] = []

  if (!isHttpUrl(launch.livestreamUrl))
    issues.push({ field: 'livestreamUrl', level: 'error', message: 'Launch Livestream URL must be a valid URL (https://…).' })

  if (launch.countdown && launchTargetTimestamp(launchDate, launch) === null)
    issues.push({ field: 'time', level: 'warning', message: 'Countdown hidden. Enter a launch date and a time with a zone such as 14:30 UTC or 20:00 +05:30.' })

  const { windowStart, windowEnd } = launch
  if (windowStart && windowEnd && windowStart > windowEnd)
    issues.push({ field: 'windowEnd', level: 'error', message: 'Launch window end must be on or after the window start.' })

  // datetime-local starts "YYYY-MM-DD" — compare that day part against the base
  // launch date (both zero-padded ISO days sort chronologically).
  const day = (launchDate || '').trim()
  if (day && windowStart && day < windowStart.slice(0, 10))
    issues.push({ field: 'windowStart', level: 'warning', message: 'Launch date is before the launch window opens.' })
  if (day && windowEnd && day > windowEnd.slice(0, 10))
    issues.push({ field: 'windowEnd', level: 'warning', message: 'Launch date is after the launch window closes.' })

  return issues
}
