import { slugifyUnicode } from '../../../lib/utils.ts'
import { preciseLaunch } from './missionReview.ts'
import type { GuideCopy } from './guideContent.ts'
import type { indexMission } from './missionExplorer.ts'
import type { ExplorerCard } from './explorerQuery.ts'
import type { Mission } from '@/types/mission'
import type { FaqEntry } from '../../seo/jsonLd'

type Entry = ReturnType<typeof indexMission>
export type GuideLink = { path: string; title: string; kind: GuideCopy['kind']; featured?: boolean }
export type Guide = GuideCopy & { path: string; cards: ExplorerCard[]; indexable: boolean; publishedAt?: string }

export function guidePath(copy: GuideCopy) {
  if (copy.kind === 'upcoming') return '/missions/upcoming' + (copy.year ? '/' + copy.year : '')
  const slug = copy.kind === 'compare' ? copy.pair.join('-vs-') : copy.key
  return '/missions/' + copy.kind + '/' + slug
}

// Compare only the recorded precision. A July target remains relevant through July.
function eligibleTarget(entry: Entry, today: string) {
  return entry.card.review === 'reviewed' && ['confirmed', 'estimated', 'year', 'month'].includes(entry.schedule)
    && !!entry.date && entry.date >= today.slice(0, entry.date.length)
}

function annualCopy(year: string, entries: Entry[]): GuideCopy {
  const names = entries.slice(0, 3).map(e => e.card.name).join(', ')
  const confirmed = entries.filter(e => e.schedule === 'confirmed').length
  const dayCount = confirmed === 0 ? 'None has a confirmed launch day.'
    : confirmed === 1 ? 'One has a confirmed launch day.' : confirmed + ' have confirmed launch days.'
  return {
    kind: 'upcoming', year, title: 'Upcoming space missions in ' + year,
    intro: 'Explore launch targets with a current editorial review for ' + year + ', including ' + names + '.',
    focus: 'How firm are these dates?',
    explanation: `The catalogue lists ${entries.length} reviewed launch ${entries.length === 1 ? 'target' : 'targets'} for ${year}. ${dayCount} The guide preserves the precision of each schedule. A month or year leaves the day open. Dates can move as launch teams assess readiness.`,
    questions: [
      { question: 'Which missions are targeting ' + year + '?', answer: entries.map(e => e.card.name + ' · ' + e.card.launchLabel).join('. ') + '.' },
      { question: 'Why does this list change?', answer: 'Missions leave this list when the launch period passes, a review expires, or the agency changes the target. Check each mission’s sources for the review date.' },
    ],
    further: ['All upcoming missions', '/missions/upcoming'],
  }
}

// Five independent checks on new landing pages only. Existing mission URLs
// keep their established index status and translation rules.
export function guideQuality(copy: GuideCopy, cards: ExplorerCard[]) {
  const checks = {
    context: !!copy.focus.trim() && copy.intro.trim().length >= 60 && copy.explanation.trim().length >= 160,
    answers: new Set(copy.questions.filter(q => q.question.trim() && q.answer.trim()).map(q => q.question.trim())).size >= 2,
    evidence: cards.length > 0 && cards.every(c => !!c.slug && !!c.name.trim() && !!c.description.trim()),
    coverage: copy.kind === 'compare' ? cards.length === 2 && copy.pair.every(slug => cards.some(c => c.slug === slug))
      : copy.kind === 'upcoming' && copy.year ? cards.length >= 2 && cards.every(c => c.review === 'reviewed') : cards.length >= 1,
    distinct: new Set(cards.map(c => c.slug)).size === cards.length && !!copy.further[1],
  }
  const values = Object.values(checks)
  return { checks, score: values.filter(Boolean).length, indexable: values.every(Boolean) }
}

export function guideKey(value: string) {
  return slugifyUnicode(value, 200)
}

// Build one index per catalogue so adding more editorial guides doesn't
// require scanning every mission again for each agency and comparison.
function groupEntries(entries: Entry[]) {
  const subjects = { agency: new Map<string, Entry[]>(), destination: new Map<string, Entry[]>() }
  const slugs = new Map<string, Entry>()
  for (const entry of entries) {
    slugs.set(entry.card.slug, entry)
    for (const kind of ['agency', 'destination'] as const) {
      const groups = subjects[kind]
      const keys = new Set(entry.options[kind].map(option => guideKey(option.value)))
      keys.forEach(key => {
        const group = groups.get(key)
        if (group) group.push(entry)
        else groups.set(key, [entry])
      })
    }
  }
  return { subjects, slugs }
}

export function buildGuides(entries: Entry[], today: string, published: GuideCopy[]): Guide[] {
  if (!published.length) return []
  const { subjects, slugs } = groupEntries(entries)
  const planned = entries.filter(e => ['upcoming', 'in-development'].includes(e.card.status) && e.card.outcome === 'unknown')
  const dated = planned.filter(e => eligibleTarget(e, today)).sort((a, b) => a.date.localeCompare(b.date))
  const years = published.some(g => g.kind === 'upcoming')
    ? Array.from(new Set(dated.map(e => e.card.year))) : []
  const copies = [...published, ...years.map(year => annualCopy(year, dated.filter(e => e.card.year === year)))]
  const guides: Guide[] = []
  for (const copy of copies) {
    let matches: Entry[]
    if (copy.kind === 'compare') {
      matches = copy.pair.flatMap(slug => slugs.get(slug) ?? [])
      if (matches.length !== 2) continue
    } else if (copy.kind === 'upcoming') {
      matches = copy.year ? dated.filter(e => e.card.year === copy.year)
        : [...dated, ...planned.filter(e => !eligibleTarget(e, today))]
    } else {
      matches = subjects[copy.kind].get(copy.key) || []
    }
    if (!matches.length) continue
    const cards = matches.map(e => {
      const upcoming = ['upcoming', 'in-development'].includes(e.card.status)
      if (!upcoming || eligibleTarget(e, today)) return e.card
      return { ...e.card, launchLabel: 'Launch date pending' }
    })
    const { indexable } = guideQuality(copy, cards)
    guides.push({ ...copy, cards, indexable, path: guidePath(copy) })
  }
  return guides.sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
}

export function guideLinks(guides: Guide[], slug?: string): GuideLink[] {
  return guides.filter(g => !slug || g.cards.some(card => card.slug === slug))
    .map(({ path, title, kind, featured }) => ({ path, title, kind, featured }))
}

export function missionQuestions(m: Mission, today = new Date().toISOString().slice(0, 10)): FaqEntry[] {
  const entries: FaqEntry[] = []
  const planned = ['upcoming', 'in-development'].includes(m.status)
  if (planned) {
    const target = m.review.target || m.launchDate
    const current = target && m.reviewState === 'reviewed' && m.review.schedule !== 'unspecified'
      && target >= today.slice(0, target.length)
    entries.push({
      question: `When is ${m.name} expected to launch?`,
      answer: current ? m.launchLabel + '. This schedule can change. See the review dates and sources below.'
        : 'We don’t have a current, reviewed launch target. Any unconfirmed date shown in the mission record is provisional.',
    })
  } else if (m.launchDate && m.launchDate <= today && ['completed', 'active'].includes(m.status) && m.launchLabel && preciseLaunch(m.review, m.status, m.reviewState)) {
    entries.push({ question: `When did ${m.name} launch?`, answer: m.launchLabel + '.' })
  }
  if (m.identity.objective) entries.push({ question: `What is the goal of ${m.name}?`, answer: m.identity.objective })
  if (m.agency?.name) {
    const partners = m.collaborators.filter(c => c.role === 'partner').map(c => c.agency.name)
    entries.push({ question: `Who leads ${m.name}?`, answer: m.agency.name + ' is the lead agency.' +
      (partners.length ? ' Partner agencies include ' + partners.join(', ') + '.' : '') })
  }
  if (m.specifications.instruments.length) entries.push({
    question: `What instruments does ${m.name} carry?`, answer: 'The listed instruments include ' + m.specifications.instruments.join(', ') + '.',
  })
  return entries
}
