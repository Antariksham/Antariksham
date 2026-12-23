import { unstable_cache } from 'next/cache'
import { publicReports } from './missionReports'
import { normalizeCards } from './missionCards'
import { launchDay, readReview, reviewState, scheduleLabel } from './missionReview'
import { contentDate } from '@/modules/seo/contentDate'
import { cache } from 'react'
import { supabase } from '@/lib/supabase'
import type {
  Mission, MissionCard,
  MissionCollaborator, CollaboratorRole, AgencyRef,
} from '@/types/mission'
import { identityFromDetails } from './missionIdentity'
import { effectiveClassification } from './missionClassification'
import { specificationsFromDetails } from './missionSpecifications'
import { objectivesFromDetails } from './missionObjectives'
import { normalizeTimeline } from './missionTimeline'
import { launchFromDetails } from './missionLaunch'
import { effectiveMedia } from './missionMedia'
import { DEFAULT_LANGUAGE, isLanguageCode, type LanguageCode } from '@/lib/i18n'

// Detects "column missions.details does not exist" so the public mission page
// keeps rendering before migration 20260726140000_mission_details.sql is applied.
export function isMissingDetailsColumn(error: any): boolean {
  const msg = (error?.message || '').toLowerCase()
  return msg.includes('details') && (msg.includes('does not exist') || msg.includes('column') || error?.code === '42703')
}

interface MissionTranslation { language_code: string; updated_at: string; name: string; description: string | null }

// Published translations for a mission (all languages). Tolerant: if the
// mission_translations table doesn't exist yet or the query fails, returns []
// so the English content still renders.
async function fetchMissionTranslations(missionId: string): Promise<MissionTranslation[]> {
  const { data, error } = await supabase
    .from('mission_translations')
    .select('language_code, updated_at, name, description')
    .eq('mission_id', missionId)
    .eq('is_published', true)
  if (error || !data) return []
  return data as MissionTranslation[]
}

const MISSION_CARD_SELECT = `
  id, name, slug, description, status, launch_date,
  mission_type, featured_image, destination, featured,
  space_agencies ( name, short_name )
`

// Fetch only review and short copy from details, avoiding galleries and timelines.
function cardQuery(withReview: boolean) {
  const select = withReview ? MISSION_CARD_SELECT + ', review:details->review, summary:details->identity->>summary' : MISSION_CARD_SELECT
  return supabase.from('missions').select(select)
}

type CardQuery = ReturnType<typeof cardQuery>
async function fetchCards(configure: (query: CardQuery) => CardQuery) {
  const result = await configure(cardQuery(true))
  return isMissingDetailsColumn(result.error) ? await configure(cardQuery(false)) : result
}

const MISSION_FULL_SELECT_BASE = `
  id, name, slug, description, status, launch_date,
  mission_type, featured_image, destination, featured,
  timeline, created_at, updated_at, agency_id,
  space_agencies ( id, name, slug, short_name, country, logo_url, description, website_url )
`
const MISSION_FULL_SELECT = `${MISSION_FULL_SELECT_BASE}, details`

// Homepage "Active & Upcoming Missions" grid. Driven by status, NOT the
// `featured` flag — `featured` is exclusive (only one row can hold it), so
// relying on it here would let the grid show at most one mission. Filtering by
// status keeps the grid populated regardless of which single mission is
// featured for the hero. Active/upcoming missions come first; if there aren't
// enough to fill the grid, it tops up with the most recent missions of any
// status so the section never looks sparse.
export async function getActiveMissions(limit = 4): Promise<MissionCard[] | null> {
  const { data, error } = await fetchCards(query => query
    .in('status', ['active', 'upcoming'])
    .order('launch_date', { ascending: false, nullsFirst: false })
    .limit(limit))

  if (error) return null
  const primary = data || []
  if (primary.length >= limit) return normalizeCards(primary)

  // Top up with the most recent missions of any other status.
  const excludeIds = primary.map((m: any) => m.id)
  const { data: extra, error: fillError } = await fetchCards(query => {
    if (excludeIds.length) query = query.not('id', 'in', `(${excludeIds.join(',')})`)
    return query.not('status', 'in', '(active,upcoming)')
      .order('launch_date', { ascending: false, nullsFirst: false })
      .limit(limit - primary.length)
  })
  if (fillError && !primary.length) return null
  return normalizeCards([...primary, ...(extra || [])])
}

// Only successful public lookups belong in the cross-request cache. A miss
// must not persist under arbitrary URLs or hide newly published missions.
class MissingMission extends Error {}
const missionRecord = unstable_cache(async (slug: string) => {
  let { data, error }: { data: any; error: any } = await supabase
    .from('missions')
    .select(MISSION_FULL_SELECT)
    .eq('slug', slug)
    .maybeSingle()

  // Degrade gracefully if the details migration hasn't been applied yet.
  if (error && isMissingDetailsColumn(error)) {
    ({ data, error } = await supabase.from('missions').select(MISSION_FULL_SELECT_BASE).eq('slug', slug).maybeSingle())
  }

  if (error) {
    console.error('Mission lookup failed', error.code)
    throw new Error('Mission temporarily unavailable')
  }
  if (!data) throw new MissingMission()

  const [translations, collaborators] = await Promise.all([
    fetchMissionTranslations(data.id),
    fetchCollaborators((data as any).details?.classification),
  ])
  return { data, translations, collaborators }
}, ['public-mission-v1'], { revalidate: 120, tags: ['mission-catalogue'] })

// Recompute review deadlines, schedules and language fallback for each
// request. Metadata and the page body still share the same result.
export const getMissionBySlug = cache(async (
  slug: string,
  lang: LanguageCode = DEFAULT_LANGUAGE,
): Promise<Mission | null> => {
  try {
    const { data, translations, collaborators } = await missionRecord(slug)
    return normalizeFull(data, lang, translations, collaborators)
  } catch (error) {
    if (error instanceof MissingMission) return null
    throw error
  }
})

// Resolve the partner / commercial / institution agency ids stored in a
// mission's classification into display refs, preserving role + order and
// dropping ids that don't resolve. Tolerant: returns [] on any failure.
async function fetchCollaborators(classification: any): Promise<MissionCollaborator[]> {
  if (!classification || typeof classification !== 'object') return []
  const roles: [CollaboratorRole, unknown][] = [
    ['partner',     classification.agencies?.partners],
    ['commercial',  classification.agencies?.commercial],
    ['institution', classification.agencies?.institutions],
  ]
  const ids = Array.from(new Set(
    roles.flatMap(([, arr]) => (Array.isArray(arr) ? arr : []))
         .filter((x): x is string => typeof x === 'string' && x.length > 0),
  ))
  if (!ids.length) return []

  const { data, error } = await supabase
    .from('space_agencies')
    .select('id, name, slug, short_name, country, logo_url, website_url')
    .in('id', ids)
  if (error || !data) return []

  const byId = new Map<string, AgencyRef>(
    data.map((a: any) => [a.id, {
      id: a.id, name: a.name, shortName: a.short_name, slug: a.slug,
      country: a.country, logoUrl: a.logo_url || null, websiteUrl: a.website_url || null,
    }]),
  )

  const out: MissionCollaborator[] = []
  for (const [role, arr] of roles) {
    for (const id of (Array.isArray(arr) ? arr : [])) {
      const agency = typeof id === 'string' ? byId.get(id) : undefined
      if (agency) out.push({ role, agency })
    }
  }
  return out
}

export async function getAllMissionSlugs(): Promise<string[]> {
  const { data, error } = await supabase
    .from('missions')
    .select('slug')

  if (error) return []
  return (data || []).map((r: any) => r.slug)
}

// ── Normalizers ───────────────────────────────────────────────

function normalizeFull(
  row: any,
  lang: LanguageCode = DEFAULT_LANGUAGE,
  translations: MissionTranslation[] = [],
  collaborators: MissionCollaborator[] = [],
): Mission {
  const day = launchDay(row.launch_date)
  const review = readReview(row.details?.review, day)
  const state = reviewState(review)
  const classification = effectiveClassification(row.details?.classification, {
    status: row.status, missionType: row.mission_type, destination: row.destination || '',
  })
  // The editor maps in-development to a default stage. Readers should see
  // the original, broader status until an editor has selected that stage.
  if (!row.details?.classification?.status) classification.status = row.status
  const ag = row.space_agencies
  const t = lang !== DEFAULT_LANGUAGE ? translations.find(x => x.language_code === lang) || null : null
  const served: LanguageCode = t ? lang : DEFAULT_LANGUAGE
  const otherLangs = translations
    .map(x => x.language_code)
    .filter((c): c is LanguageCode => isLanguageCode(c) && c !== DEFAULT_LANGUAGE)
  return {
    id:            row.id,
    review, reviewState: state,
    launchLabel:   scheduleLabel(review, day, row.status, state),
    name:          t?.name || row.name,
    slug:          row.slug,
    agencyId:      row.agency_id || '',
    description:   (t?.description ?? row.description) || '',
    status:        row.status,
    launchDate:    day || null,
    missionType:   row.mission_type,
    featuredImage: row.featured_image || null,
    destination:   row.destination || null,
    featured:      row.featured || false,
    reports:       publicReports(row.details?.reports),
    timeline:      normalizeTimeline(row.timeline).map(event => {
      delete event.notes // Internal notes must never cross the public rendering boundary.
      return event
    }),
    identity:      identityFromDetails(row.details),
    classification,
    collaborators,
    specifications: specificationsFromDetails(row.details),
    objectives:     objectivesFromDetails(row.details),
    launch:         launchFromDetails(row.details),
    media:          effectiveMedia(row.details, row.featured_image || null),
    createdAt:     row.created_at || '',
    updatedAt:     contentDate(row.updated_at, row.created_at, t?.updated_at) || '',
    agency:        ag ? {
      id:          ag.id,
      name:        ag.name,
      slug:        ag.slug,
      shortName:   ag.short_name,
      country:     ag.country,
      logoUrl:     ag.logo_url || null,
      description: ag.description || null,
      websiteUrl:  ag.website_url || null,
    } : null,
    language:            served,
    availableLanguages: [DEFAULT_LANGUAGE, ...Array.from(new Set(otherLangs))],
  }
}
