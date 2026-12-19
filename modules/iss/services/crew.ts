import type { ISSCrew, ISSRoster } from '@/types/api'

const HOUR = 60 * 60 * 1000
const RETRY = 5 * 60 * 1000

function field(value: unknown): string | undefined {
  if (typeof value !== 'string') return
  const text = value.trim()
  return text && text.length <= 100 ? text : undefined
}

// People in Space includes other spacecraft and stations. Neither the global
// count nor the vehicle a person launched on tells us where they are now.
export function parseCrew(data: unknown): ISSCrew[] {
  if (!data || typeof data !== 'object' || !('people' in data) || !Array.isArray(data.people)) return []
  const members = new Map<string, ISSCrew>()
  for (const person of data.people) {
    if (person?.iss !== true) continue
    const name = field(person.name)
    if (!name) continue
    const key = name.toLowerCase()
    if (!members.has(key)) members.set(key, {
      name,
      craft: 'ISS',
      agency: field(person.agency),
      role: field(person.position),
      spacecraft: field(person.spacecraft),
    })
  }
  return Array.from(members.values())
}

// One cache per warm server instance. Only a successful, nonempty roster can
// advance the check time. Never present an old snapshot as a fresh reading.
export function createCrewLoader(url: string, request = fetch, now = Date.now) {
  let last: { crew: ISSCrew[]; checked: number } | undefined
  let nextAttempt = 0
  let inFlight: Promise<void> | undefined

  async function refresh() {
    try {
      const response = await request(url, { cache: 'no-store', signal: AbortSignal.timeout(4000) })
      const crew = response.ok ? parseCrew(await response.json()) : []
      if (crew.length) {
        last = { crew, checked: now() }
        nextAttempt = last.checked + HOUR
        return
      }
    } catch {
      // Network errors, timeouts and malformed JSON follow the same retry policy.
    }
    nextAttempt = now() + RETRY
  }

  return async function getCrew(): Promise<ISSRoster> {
    if (now() >= nextAttempt) {
      inFlight ??= refresh().finally(() => { inFlight = undefined })
      await inFlight
    }
    if (!last || now() - last.checked >= 24 * HOUR) {
      return { crew: [], crewStatus: 'unavailable', crewCheckedAt: null }
    }
    return {
      crew: last.crew,
      crewStatus: now() - last.checked >= HOUR ? 'stale' : 'fresh',
      crewCheckedAt: new Date(last.checked).toISOString(),
    }
  }
}
