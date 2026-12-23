import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { supabaseAdmin } from '@/lib/supabase'
import { getMissionCatalogue } from './getMissionCatalogue'
import { parseGuide, type GuideCopy } from './guideContent'
import { buildGuides, guidePath } from './missionGuides'

// The table is private. Only these three columns may enter the public cache.
// Never fall back to seed data, even if every guide has been unpublished.
const publishedCopies = unstable_cache(async () => {
  const db = supabaseAdmin()
  const guides: (GuideCopy & { publishedAt: string })[] = []
  let start = 0
  for (;;) {
    const { data, error, count } = await db.from('mission_guides')
      .select('path,published,published_at', { count: 'exact' }).not('published', 'is', null)
      .order('path').range(start, start + 99)
    // During the release window the table may not exist in PostgREST yet.
    if (error?.code === 'PGRST205' || error?.code === '42P01') return []
    if (error || !data || count === null) throw new Error('Mission guide storage unavailable')
    for (const row of data) {
      try {
        const copy = parseGuide(row.published)
        if (guidePath(copy) === row.path && row.published_at) guides.push({ ...copy, publishedAt: row.published_at })
      } catch {
        console.warn('Skipping invalid published mission guide')
      }
    }
    start += data.length
    if (start === count) break
    if (!data.length || start > count) throw new Error('Incomplete mission guide list')
  }
  return guides
}, ['published-mission-guides-v2'], { revalidate: 120, tags: ['mission-guides'] })

// Share one snapshot for metadata, the rendered page and related links.
export const getMissionGuides = cache(async () => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return []
  const [catalogue, copies] = await Promise.all([getMissionCatalogue(), publishedCopies()])
  if (!catalogue) throw new Error('Mission catalogue temporarily unavailable')
  return buildGuides(catalogue.entries, new Date().toISOString().slice(0, 10), copies)
})

// Keep the original directory, mission pages and Explore usable during rollout.
export async function optionalMissionGuides() {
  return getMissionGuides().catch(() => {
    console.warn('Mission guide links are temporarily unavailable')
    return []
  })
}
