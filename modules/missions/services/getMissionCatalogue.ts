import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { supabase } from '@/lib/supabase'
import { isMissingDetailsColumn } from './getMissions'
import { missionOverview, spotlightMissions } from './missionControl'
import { indexMission, type CatalogueRow } from './missionExplorer'

const fields = 'id,slug,name,description,status,mission_type,agency_id,destination,launch_date,featured,featured_image,timeline,space_agencies(name,short_name)'
const details = 'review:details->review,identity:details->identity,classification:details->classification,specifications:details->specifications,launch:details->launch'

// Build one projection for the dashboard and all directory queries, never
// a separate cache entry per search term. Refresh reviews at the UTC boundary.
const catalogue = unstable_cache(async (today: string) => {
  const rows: CatalogueRow[] = []
  const limit = 200
  let legacy = false
  for (;;) {
    const { data, error, count } = await supabase.from('missions')
      .select(legacy ? fields : fields + ',' + details, { count: 'exact' })
      .order('launch_date', { ascending: false, nullsFirst: false }).order('id')
      .range(rows.length, rows.length + limit - 1)
    if (error && !legacy && isMissingDetailsColumn(error)) {
      legacy = true
      continue
    }
    if (error || !data || count === null) throw new Error('Mission catalogue unavailable')
    rows.push(...(data as unknown as CatalogueRow[]))
    if (rows.length === count) break
    if (!data.length || rows.length > count) throw new Error('Incomplete mission catalogue')
  }
  const entries = rows.map(indexMission)
  const cards = entries.map(e => e.card)
  return {
    overview: missionOverview(rows, today),
    featured: spotlightMissions(cards.filter((_, i) => rows[i].featured), cards.slice(0, 12)),
    entries,
  }
}, ['mission-explorer-v4'], { revalidate: 120, tags: ['mission-catalogue'] })

export const getMissionCatalogue = cache(async () => {
  try {
    return await catalogue(new Date().toISOString().slice(0, 10))
  } catch (error) {
    console.error('Mission catalogue unavailable', error)
    return null
  }
})
