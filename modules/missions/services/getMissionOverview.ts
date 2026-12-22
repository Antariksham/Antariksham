import { supabase } from '@/lib/supabase'
import { missionOverview, type OverviewRow } from './missionControl'

// Read only the fields needed for the catalogue totals and event strip.
// Counts must include missions beyond the first page of cards.
export async function getMissionOverview() {
  const rows: OverviewRow[] = []
  const limit = 200
  for (;;) {
    const { data, error, count } = await supabase.from('missions')
      .select('slug,name,status,agency_id,launch_date,timeline,review:details->review', { count: 'exact' })
      .order('id').range(rows.length, rows.length + limit - 1)
    if (error || !data || count === null) {
      console.error('Mission overview unavailable', error?.code)
      return null
    }
    rows.push(...data)
    if (rows.length === count) break
    if (!data.length || rows.length > count) return null
  }
  return missionOverview(rows, new Date().toISOString().slice(0, 10))
}
