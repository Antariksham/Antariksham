import type { MissionCard } from '@/types/mission'
import { launchDay, readReview, reviewState, scheduleLabel } from './missionReview.ts'

export function normalizeCards(rows: any[]): MissionCard[] {
  return rows.map(row => {
    const day = launchDay(row.launch_date)
    const review = readReview(row.review, day)
    return {
      launchLabel:   scheduleLabel(review, day, row.status, reviewState(review)),
      id:            row.id,
      name:          row.name,
      slug:          row.slug,
      description:   (typeof row.summary === 'string' && row.summary.trim()) || row.description || '',
      status:        row.status,
      launchDate:    day || null,
      missionType:   row.mission_type,
      featuredImage: row.featured_image || null,
      destination:   row.destination || null,
      agency:        row.space_agencies
        ? { name: row.space_agencies.name, shortName: row.space_agencies.short_name }
        : null,
    }
  })
}
