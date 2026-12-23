import type { Mission, MissionTimeline } from '@/types/mission'
import type { ExplorerCard } from './explorerQuery.ts'
import { launchTargetTimestamp } from './missionLaunch.ts'
import { preciseLaunch, validDay } from './missionReview.ts'
import { matchBodyForDestination } from '../../explore/services/bodyMissions.ts'
import { BODY_BY_ID, SOLAR_BODIES } from '../../explore/services/solarSystemBodies.ts'
import { timelineStatusMeta } from './missionTimeline.ts'
import { externalUrl } from './missionReports.ts'

type Flight = Pick<Mission, 'launch' | 'launchDate' | 'review' | 'reviewState' | 'status'>

export function missionClock(m: Flight) {
  if (!m.launchDate || !preciseLaunch(m.review, m.status, m.reviewState)) return null
  const target = launchTargetTimestamp(m.launchDate, m.launch)
  if (['upcoming', 'in-development'].includes(m.status) && m.launch.countdown
    && target !== null && m.launch.success === 'unknown') return { mode: 'countdown' as const, target }
  if (m.status !== 'active' || m.launch.success === 'failure' || !validDay(m.launchDate)) return null
  // Date-only records support calendar days, never second-level precision.
  return target === null ? { mode: 'days' as const, target: Date.parse(m.launchDate) } : { mode: 'elapsed' as const, target }
}

export function displayTimeline(m: Pick<Mission, 'timeline' | 'launchLabel' | 'launch' | 'status'>) {
  let found = false
  const events: MissionTimeline[] = m.timeline.map(event => {
    if (!/^launch$/i.test(event.eventType || '') && !/^(scheduled |estimated )?(launch|liftoff)$/i.test(event.title)) return event
    found = true
    // A changed target in the schedule supersedes a previously entered launch date.
    return m.launchLabel ? { ...event, date: m.launchLabel, time: '', timezone: '' } : event
  })
  if (!found && m.launchLabel) {
    const flown = m.status !== 'cancelled' && m.launch.success !== 'failure' &&
      (['active', 'completed'].includes(m.status) || m.launch.success === 'success')
    const status = m.status === 'cancelled' ? 'cancelled' : flown ? 'completed' : undefined
    // A schedule alone is never evidence that a launch took place.
    const launch: MissionTimeline = {
      title: flown ? 'Launch' : 'Launch schedule', date: m.launchLabel, description: m.launch.rocket,
      detailedDescription: m.launchLabel.startsWith('Unconfirmed') ? 'This date has not been confirmed by a current editorial review. It may change.' : '',
      completed: flown, status, location: m.launch.site,
    }
    const firstFlight = events.findIndex(e => e.waypoint)
    const afterDevelopment = events.findIndex(e => !['Announcement', 'Approval', 'Construction', 'Testing', 'Launch Window'].includes(e.eventType || ''))
    const fallback = flown && afterDevelopment >= 0 ? afterDevelopment : events.length
    events.splice(firstFlight < 0 ? fallback : firstFlight, 0, launch)
  }
  return events
}

function bodyInfo(location: string) {
  const id = matchBodyForDestination(location, SOLAR_BODIES)
  if (!id) return
  const { name, tagline, color } = BODY_BY_ID[id]
  return { id, name, tagline, color }
}

export interface JourneyStop {
  name: string
  role: string
  detail: string
  source?: string
  body?: ReturnType<typeof bodyInfo>
}

export function journeyStops(m: Pick<Mission, 'timeline' | 'launchLabel' | 'launch' | 'classification'>) {
  const stops: JourneyStop[] = [{
    name: 'Earth', role: 'Departure', body: bodyInfo('Earth'),
    detail: [m.launch.site, m.launch.rocket, m.launchLabel].filter(Boolean).join(' · '),
  }]
  for (const e of m.timeline) {
    if (!e.waypoint || !(e.title || e.location) || e.status === 'cancelled' || /^launch$/i.test(e.eventType || '')) continue
    stops.push({
      name: e.location || e.title, body: bodyInfo(e.location || ''),
      role: [e.eventType, timelineStatusMeta(e.status || '').label].filter(Boolean).join(' · '),
      detail: [e.date, e.location && e.title, e.description].filter(Boolean).join(' · '),
      source: externalUrl(e.sourceUrl),
    })
  }
  // Secondary targets are not necessarily consecutive stops. Keep them in the fact panel.
  const target = m.classification.destinations[0]
  if (target) stops.push({ name: target, role: 'Primary destination', body: bodyInfo(target), detail: '' })
  return stops
}

export function similarMissions(m: Pick<Mission, 'id' | 'classification' | 'agency' | 'status'>, cards: ExplorerCard[], limit = 3) {
  const bodies = m.classification.destinations.map(d => bodyInfo(d)?.id).filter(Boolean)
  const rank = (card: ExplorerCard) =>
    (card.destinations.some(d => m.classification.destinations.includes(d) || bodies.includes(bodyInfo(d)?.id)) ? 8 : 0)
    + (card.types.some(t => m.classification.types.includes(t)) ? 4 : 0)
    + (card.agency?.shortName && card.agency.shortName === m.agency?.shortName ? 2 : 0)
    + (card.status === m.status ? 1 : 0)
  return cards.filter(c => c.id !== m.id).map(card => ({ card, rank: rank(card) }))
    .sort((a, b) => b.rank - a.rank).slice(0, limit).map(row => row.card)
}
