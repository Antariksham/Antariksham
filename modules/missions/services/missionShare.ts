import { MAX_COMPARE, type ExplorerCard } from './explorerQuery.ts'
import { clampDescription, isLatinRenderable } from '../../seo/socialMeta.ts'
import type { Guide } from './missionGuides.ts'

export type ShareFormat = 'landscape' | 'story'
export type ShareDetails = { title: string; path: string }
export type PrintCopy = ShareDetails & { label: string; detail: string; count?: number }
type Subject = { kind: 'mission'; slug: string; hindi: boolean }
  | { kind: 'guide' } | { kind: 'comparison'; slugs: string[] }

export function comparisonPath(slugs: string[]) {
  return '/missions?' + new URLSearchParams({ compare: slugs.join(',') })
}

// Do not copy the referring query, search terms or private preview host into
// public share links. The renderer accepts no text or remote image parameters.
export function cardPath(path: string, format: ShareFormat = 'landscape') {
  const params = new URLSearchParams({ path })
  if (format === 'story') params.set('format', format)
  return '/og/mission?' + params
}

export function shareSubject(path: string): Subject | null {
  if (!path || path.length > 900) return null
  const mission = path.match(/^\/(hi\/)?mission\/([a-z0-9-]{1,200})$/)
  if (mission) return { kind: 'mission', slug: mission[2], hindi: !!mission[1] }
  if (/^\/missions\/(?:(?:agency|destination|compare)\/[a-z0-9-]{1,410}|upcoming(?:\/\d{4})?)$/.test(path)) {
    return { kind: 'guide' }
  }
  if (!path.startsWith('/missions?compare=')) return null
  const slugs = new URLSearchParams(path.slice('/missions?'.length)).get('compare')?.split(',') ?? []
  if (slugs.length < 2 || slugs.length > MAX_COMPARE || new Set(slugs).size !== slugs.length
    || slugs.some(s => !/^[a-z0-9-]{1,200}$/.test(s)) || path !== comparisonPath(slugs)) return null
  return { kind: 'comparison', slugs }
}

export function comparisonDetails(cards: Pick<ExplorerCard, 'slug' | 'name'>[]): ShareDetails {
  return { title: cards.map(c => c.name).join(' vs '), path: comparisonPath(cards.map(c => c.slug)) }
}

export function resolveComparison(slugs: string[], entries: { card: ExplorerCard }[]): PrintCopy | null {
  const path = comparisonPath(slugs)
  if (shareSubject(path)?.kind !== 'comparison') return null
  const cards = slugs.flatMap(slug => entries.find(e => e.card.slug === slug)?.card || [])
  if (cards.length !== slugs.length) return null
  return {
    ...comparisonDetails(cards), label: 'Mission comparison',
    detail: 'Compare destinations, spacecraft and launch details side by side.',
    count: cards.length,
  }
}

export const guideLabels = { agency: 'Agency guide', destination: 'Destination guide', compare: 'Mission comparison', upcoming: 'Launch guide' }

export function guidePrintCopy(guide: Guide): PrintCopy {
  return {
    title: guide.title, path: guide.path, label: guideLabels[guide.kind],
    detail: guide.focus, count: guide.cards.length,
  }
}

// Do not repeat provisional schedules or lifecycle claims on static artwork.
export function missionPrintCopy(card: ExplorerCard, path: string): PrintCopy {
  const agency = card.agency?.shortName || card.agency?.name
  const detail = [agency, ...card.destinations.slice(0, 2)].filter(Boolean).join('  /  ')
  return { title: card.name, path, label: path.startsWith('/hi/') ? 'Mission profile · Hindi edition' : 'Mission profile', detail }
}

// The image renderer bundles a Latin typeface. QR links keep their actual
// language and the browser share sheet always uses the localized title.
export function printText(value: string, limit: number, fallback: string) {
  const clean = value.replace(/\s+/g, ' ').trim()
  if (!clean || !isLatinRenderable(clean)) return fallback
  return clampDescription(clean, limit)
}
