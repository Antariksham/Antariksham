import { matchBodyForDestination } from '../../explore/services/bodyMissions.ts'
import { SOLAR_BODIES, BODY_BY_ID } from '../../explore/services/solarSystemBodies.ts'
import { effectiveClassification, typeLabel } from './missionClassification.ts'
import { normalizeIdentity } from './missionIdentity.ts'
import { normalizeLaunch, launchSuccessMeta } from './missionLaunch.ts'
import { normalizeSpecifications } from './missionSpecifications.ts'
import { readReview, reviewState, REVIEW_LABELS } from './missionReview.ts'
import { normalizeCards } from './missionCards.ts'
import { FILTERS, PAGE_SIZE, type ExplorerCard, type ExplorerQuery, type Facets, type Filter, type Option, type Results } from './explorerQuery.ts'
import type { OverviewRow } from './missionControl.ts'
import type { MissionType } from '@/types/mission'

export interface CatalogueRow extends OverviewRow {
  id: string
  mission_type: MissionType
  description: string | null
  featured_image: string | null
  featured: boolean
  destination: string | null
  space_agencies: { name: string; short_name: string } | null
  identity?: unknown
  classification?: unknown
  specifications?: unknown
  launch?: unknown
}

const separators = new RegExp('[^\\p{L}\\p{N}\\p{M}]+', 'gu')

function fold(text: string) {
  return text.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(separators, ' ').trim()
}

function destination(value: string) {
  const id = matchBodyForDestination(value, SOLAR_BODIES)
  const body = id ? BODY_BY_ID[id] : undefined
  return {
    value: id || fold(value).replace(/ /g, '-'), label: body?.name || value,
    color: body?.color, aliases: body?.aliases.join(' ') || '',
  }
}

// Only the card projection is returned to the browser. The search text and
// full set of indexed rows remain server-side, independent of query input.
export function indexMission(row: CatalogueRow) {
  const identity = normalizeIdentity(row.identity)
  const [base] = normalizeCards([{ ...row, summary: identity.summary }])
  const cls = effectiveClassification(row.classification, {
    status: row.status, missionType: row.mission_type, destination: row.destination || '',
  })
  const review = readReview(row.review, base.launchDate || '')
  const year = (review.target || base.launchDate || '').slice(0, 4)
  const launch = normalizeLaunch(row.launch)
  const specs = normalizeSpecifications(row.specifications)
  specs.launchVehicle ||= launch.rocket
  // Keep the search index and detail-only fields off the wire.
  const { spacecraftName, launchVehicle, dimensions, propulsion, launchMass, payloadMass,
    instruments, powerSource, missionDuration, budget, program } = specs
  const card: ExplorerCard = {
    ...base, types: cls.types, destinations: cls.destinations, year,
    specs: { spacecraftName, launchVehicle, dimensions, propulsion, launchMass, payloadMass,
      instruments, powerSource, missionDuration, budget, program },
    objective: identity.objective, review: reviewState(review), reviewedOn: review.reviewedOn,
    outcome: launch.success,
  }
  const bodies = cls.destinations.map(destination)
  const agency = base.agency?.shortName || base.agency?.name || ''
  const options = {
    agency: agency ? [{ value: agency, label: agency }] : [],
    destination: bodies.map(({ value, label, color }) => ({ value, label, color })),
    type: cls.types.map(value => ({ value, label: typeLabel(value) })),
    year: year ? [{ value: year, label: year }] : [],
    review: [{ value: card.review, label: REVIEW_LABELS[card.review] }],
    outcome: [{ value: launch.success, label: launchSuccessMeta(launch.success).label }],
  }
  const title = fold(row.name)
  const names = fold([title, row.slug, identity.shortName, identity.acronym, identity.alias, specs.spacecraftName].join(' '))
  const metadata = fold([agency, base.agency?.name, ...cls.destinations, ...bodies.map(b => b.aliases),
    ...cls.types.map(typeLabel), base.missionType, cls.status, row.status, year, specs.launchVehicle,
    specs.program, specs.missionFamily, specs.propulsion, ...specs.instruments].join(' '))
  const text = fold([row.description, identity.summary, identity.objective, identity.subtitle].join(' '))
  return { card, options, title, names, metadata, text, schedule: review.schedule, date: review.target || base.launchDate || '' }
}

type Entry = ReturnType<typeof indexMission>

function score(entry: Entry, terms: string[], phrase: string) {
  let points = entry.title === phrase ? 100 : entry.title.startsWith(phrase) ? 30 : 0
  for (const term of terms) {
    if (entry.names.includes(term)) points += 8
    else if (entry.metadata.includes(term)) points += 4
    else if (entry.text.includes(term)) points++
    else return -1
  }
  return points
}

export function explore(entries: Entry[], query: ExplorerQuery, slugs: string[], page = 1, perPage = PAGE_SIZE): Results {
  const phrase = fold(query.q)
  const terms = phrase.split(' ').filter(Boolean)
  const counts = new Map<Filter, Map<string, Option>>(FILTERS.map(key => [key, new Map()]))
  const matches: { entry: Entry; score: number }[] = []
  for (const entry of entries) {
    if (query.status !== 'all' && entry.card.status !== query.status) continue
    const rank = score(entry, terms, phrase)
    if (rank < 0) continue
    const missed = FILTERS.filter(key => query[key] && !entry.options[key].some(o => o.value === query[key]))
    // Each facet describes the available alternatives under every OTHER filter.
    if (missed.length > 1) continue
    if (!missed.length) matches.push({ entry, score: rank })
    for (const key of FILTERS) {
      if (missed.length && missed[0] !== key) continue
      const bucket = counts.get(key)!
      const seen = new Set<string>()
      for (const option of entry.options[key]) {
        if (!option.value || seen.has(option.value)) continue
        seen.add(option.value)
        const prev = bucket.get(option.value)
        if (prev) prev.count++
        else bucket.set(option.value, { ...option, count: 1 })
      }
    }
  }
  const facets = {} as Facets
  for (const key of FILTERS) {
    facets[key] = Array.from(counts.get(key)!.values()).sort((a, b) =>
      key === 'year' ? b.label.localeCompare(a.label) : a.label.localeCompare(b.label, 'en'))
  }
  matches.sort((a, b) => {
    if (query.sort === 'relevance' && a.score !== b.score) return b.score - a.score
    if (query.sort !== 'name') {
      const x = a.entry.date, y = b.entry.date
      if (Boolean(x) !== Boolean(y)) return x ? -1 : 1
      if (x !== y) return query.sort === 'oldest' ? x.localeCompare(y) : y.localeCompare(x)
    }
    return a.entry.title.localeCompare(b.entry.title, 'en') || a.entry.card.id.localeCompare(b.entry.card.id)
  })
  const offset = (page - 1) * perPage
  const selected = slugs.flatMap(slug => entries.find(e => e.card.slug === slug)?.card ?? [])
  return { missions: matches.slice(offset, offset + perPage).map(m => m.entry.card), selected, facets, total: matches.length, page }
}
