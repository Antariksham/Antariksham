import type { MissionCard, MissionStatus } from '@/types/mission'
import { launchDay, readReview, reviewState, validDay } from './missionReview.ts'
import { normalizeTimeline } from './missionTimeline.ts'

export interface OverviewRow {
  slug: string
  name: string
  status: MissionStatus
  agency_id: string | null
  timeline: unknown
  review?: unknown
  launch_date: string | null
}

interface Milestone {
  slug: string
  mission: string
  title: string
  date: string
}

export interface MissionOverview {
  total: number
  active: number
  upcoming: number
  agencies: number
  milestones: Milestone[]
}

export function missionOverview(rows: OverviewRow[], today: string): MissionOverview {
  const milestones: Milestone[] = []
  const agencies = new Set<string>()
  let active = 0
  let upcoming = 0
  for (const row of rows) {
    if (row.agency_id) agencies.add(row.agency_id)
    if (row.status === 'active') active++
    if (row.status === 'upcoming') upcoming++
    if (!['active', 'upcoming', 'in-development'].includes(row.status)) continue

    const day = launchDay(row.launch_date)
    const review = readReview(row.review, day, today)
    if (reviewState(review, today) !== 'reviewed') continue

    // The launch record is authoritative for liftoff, even if the timeline
    // still has an older target. Do not convert month or year targets to days.
    const events = new Set<string>()
    const add = (date: string, title: string) => {
      const key = date + ':' + title.toLowerCase()
      if (date < today || !validDay(date) || !title || events.has(key)) return
      events.add(key)
      milestones.push({ slug: row.slug, mission: row.name, title, date })
    }
    if (row.status !== 'active' && ['confirmed', 'estimated'].includes(review.schedule)) {
      add(day, review.schedule === 'confirmed' ? 'Scheduled launch' : 'Estimated launch')
    }
    for (const event of normalizeTimeline(row.timeline)) {
      if (event.status !== 'upcoming' || /^launch$/i.test(event.eventType || '') ||
          /^(scheduled |estimated )?(launch|liftoff)$/i.test(event.title)) continue
      add(event.date, event.title)
    }
  }
  milestones.sort((a, b) => a.date.localeCompare(b.date) || a.mission.localeCompare(b.mission))
  return { total: rows.length, active, upcoming, agencies: agencies.size, milestones: milestones.slice(0, 3) }
}

// Editorial selection first. Keep the spotlight stable while the grid is filtered.
export function spotlightMissions(featured: MissionCard[], firstPage: MissionCard[]) {
  const seen = new Set<string>()
  const slides: MissionCard[] = []
  const candidates = [...featured, ...firstPage.filter(m => m.status === 'active'), ...firstPage]
  for (const m of candidates) {
    if (seen.has(m.id)) continue
    seen.add(m.id)
    slides.push(m)
    if (slides.length === 4) break
  }
  return slides
}
