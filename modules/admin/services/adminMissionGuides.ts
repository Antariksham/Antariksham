import { supabaseAdmin } from '@/lib/supabase'
import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { GuideError, parseGuide } from '@/modules/missions/services/guideContent'
import { guidePath } from '@/modules/missions/services/missionGuides'
import { initialMissionGuides } from './initialMissionGuides'
import { advanceGuide, checkCoverage, type GuideRecord } from './guideWorkflow'

const fields = 'path,stage,draft,revision,published_at'
export class GuideConflict extends Error {}

export async function listAdminGuides() {
  const db = supabaseAdmin()
  const rows: GuideRecord[] = []
  for (;;) {
    const { data, count, error } = await db.from('mission_guides').select(fields, { count: 'exact' })
      .order('updated_at', { ascending: false }).order('path').range(rows.length, rows.length + 99)
    if (error || !data || count === null) throw new Error('Guide library unavailable')
    rows.push(...data)
    if (rows.length === count) return rows
    if (!data.length || rows.length > count) throw new Error('Incomplete guide library')
  }
}

export function missingImports(rows: GuideRecord[]) {
  return initialMissionGuides.filter(copy => !rows.some(row => row.path === guidePath(copy))).length
}

export async function writeAdminGuide(input: Record<string, unknown>, user: string) {
  const { action, revision, path } = input
  const now = new Date().toISOString()
  const db = supabaseAdmin()
  if (action === 'import') {
    // One atomic statement. An existing draft or an intentionally unpublished
    // guide must never be overwritten, including during concurrent imports.
    const rows = initialMissionGuides.map(item => {
      const draft = parseGuide(item)
      return {
        path: guidePath(draft), draft, published: draft, stage: 'published',
        updated_at: now, updated_by: user, published_at: now, revision: 1,
      }
    })
    const { error, data } = await db.from('mission_guides')
      .upsert(rows, { onConflict: 'path', ignoreDuplicates: true }).select(fields)
    if (error || !data) throw new Error('Import failed')
    return data as GuideRecord[]
  }

  if (action !== 'save' && action !== 'review' && action !== 'publish' && action !== 'unpublish' && action !== 'return') {
    throw new GuideError('Invalid action.')
  }
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0
      || typeof path !== 'string' || !/^\/missions\/[a-z0-9/-]{1,420}$/.test(path)) {
    throw new GuideError('Invalid guide or revision.')
  }
  let current: GuideRecord | null = null
  if (revision > 0) {
    const { data, error } = await db.from('mission_guides').select(fields).eq('path', path).maybeSingle()
    if (error) throw new Error('Load failed')
    if (!data || revision !== data.revision) throw new GuideConflict()
    current = data
  }
  const patch = advanceGuide(action, current, input.draft, user, now)
  if ('path' in patch && patch.path !== path) throw new GuideError('The subject and URL must match.')
  if (current && (action === 'review' || action === 'publish')) {
    const catalogue = await getMissionCatalogue()
    if (!catalogue) throw new Error('Catalogue unavailable')
    checkCoverage(parseGuide(current.draft), catalogue.entries, now.slice(0, 10))
  }

  // Check the revision again in the UPDATE, including state-only changes.
  const table = db.from('mission_guides')
  const query = current
    ? table.update(patch).eq('path', path).eq('revision', revision)
    : table.insert(patch)
  const { data, error } = await query.select(fields).maybeSingle()
  if (error?.code === '23505') throw new GuideConflict()
  if (error) throw new Error('Save failed')
  if (!data) throw new GuideConflict()
  return [data] as GuideRecord[]
}
