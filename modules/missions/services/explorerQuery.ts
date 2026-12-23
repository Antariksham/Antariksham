import type { MissionCard, MissionSpecifications, ReviewState } from '@/types/mission'

export const VIEWS = ['grid', 'list', 'timeline'] as const
export const SORTS = ['relevance', 'newest', 'oldest', 'name'] as const
export const STATUSES = ['all', 'active', 'upcoming', 'in-development', 'completed', 'failed', 'cancelled'] as const
export const FILTERS = ['agency', 'destination', 'type', 'year', 'review', 'outcome'] as const
export type Filter = typeof FILTERS[number]
export const MAX_COMPARE = 4
export const PAGE_SIZE = 12

export type ExplorerQuery = Record<Filter, string> & {
  q: string
  status: typeof STATUSES[number]
  view: typeof VIEWS[number]
  sort: typeof SORTS[number]
}

export interface ExplorerCard extends MissionCard {
  types: string[]
  destinations: string[]
  year: string
  review: ReviewState
  reviewedOn: string
  objective: string
  outcome: string
  specs: Pick<MissionSpecifications,
    'spacecraftName' | 'launchVehicle' | 'dimensions' | 'propulsion' | 'launchMass' | 'payloadMass' |
    'instruments' | 'powerSource' | 'missionDuration' | 'budget' | 'program'>
}

export type Option = { value: string; label: string; count: number; color?: string }
export type Facets = Record<Filter, Option[]>
export interface Results {
  missions: ExplorerCard[]
  total: number
  page: number
  facets: Facets
  selected: ExplorerCard[]
}

function choice<T extends string>(values: readonly T[], raw: string | null): T {
  return values.find(value => value === raw) ?? values[0]
}

export function readQuery(params: URLSearchParams): ExplorerQuery {
  const filters = {} as Record<Filter, string>
  for (const key of FILTERS) filters[key] = (params.get(key) || '').trim().slice(0, 160)
  const view = choice(VIEWS, params.get('view'))
  const sort = choice(SORTS, params.get('sort'))
  return {
    ...filters,
    q: (params.get('q') || '').slice(0, 120).trim(),
    status: choice(STATUSES, params.get('status')), view,
    sort: view === 'timeline' && sort !== 'oldest' ? 'newest' : sort,
  }
}

export const DEFAULT_QUERY = readQuery(new URLSearchParams())

export function queryParams(query: ExplorerQuery, compare: string[] = []) {
  const params = new URLSearchParams()
  for (const key of Object.keys(DEFAULT_QUERY) as (keyof ExplorerQuery)[]) {
    if (query[key] !== DEFAULT_QUERY[key]) params.set(key, query[key])
  }
  if (compare.length) params.set('compare', compare.slice(0, MAX_COMPARE).join(','))
  return params
}

export function comparisonSlugs(params: URLSearchParams) {
  const slugs = (params.get('compare') || '').split(',').map(s => s.trim()).filter(Boolean)
  return Array.from(new Set(slugs)).slice(0, MAX_COMPARE)
}
