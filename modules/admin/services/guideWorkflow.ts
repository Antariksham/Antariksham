import { GuideError, parseGuide, type GuideCopy } from '../../missions/services/guideContent.ts'
import { buildGuides, guideKey, guidePath } from '../../missions/services/missionGuides.ts'
import type { indexMission } from '../../missions/services/missionExplorer.ts'

type Entry = ReturnType<typeof indexMission>
export type GuideAction = 'save' | 'review' | 'publish' | 'unpublish' | 'return'
export type GuideRecord = {
  path: string
  stage: 'draft' | 'review' | 'published'
  draft: GuideCopy
  published_at: string | null
  revision: number
}
export type GuideChoice = { value: string; label: string }
export type GuideOptions = Record<'agency' | 'destination' | 'compare', GuideChoice[]>

export function guideOptions(entries: Entry[]): GuideOptions {
  const choices = { agency: new Map<string, string>(), destination: new Map<string, string>(), compare: new Map<string, string>() }
  for (const entry of entries) {
    choices.compare.set(entry.card.slug, entry.card.name)
    for (const kind of ['agency', 'destination'] as const) {
      for (const item of entry.options[kind]) {
        const value = guideKey(item.value)
        if (value) choices[kind].set(value, item.label)
      }
    }
  }
  const sorted = (items: Map<string, string>) => Array.from(items, ([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'en'))
  return { agency: sorted(choices.agency), destination: sorted(choices.destination), compare: sorted(choices.compare) }
}

export function checkCoverage(copy: GuideCopy, entries: Entry[], today: string) {
  const guide = buildGuides(entries, today, [copy]).find(g => g.path === guidePath(copy))
  if (!guide) throw new GuideError('The selected subject no longer has matching missions. Check the catalogue.')
  if (!guide.indexable) throw new GuideError('Check that every linked mission has a name, slug and description before review.')
}

// The path belongs to the subject. A different subject gets a new URL.
// Publishing always takes the stored review copy, never text sent with an action.
export function advanceGuide(
  action: GuideAction, current: GuideRecord | null, input: unknown, user: string, now: string,
) {
  const audit = { updated_at: now, updated_by: user, revision: (current?.revision ?? 0) + 1 }
  if (action === 'save') {
    const draft = parseGuide(input, false)
    const path = guidePath(draft)
    if (current && current.path !== path) throw new GuideError('Create a new guide to change its subject.')
    return { ...audit, path, draft, stage: 'draft' }
  }
  if (!current) throw new GuideError('Save this draft first.')
  if (action === 'review' && current.stage === 'draft') {
    return { ...audit, draft: parseGuide(current.draft), stage: 'review' }
  }
  if (action === 'return' && current.stage === 'review') return { ...audit, stage: 'draft' }
  if (action === 'publish' && current.stage === 'review') {
    const published = parseGuide(current.draft)
    if (guidePath(published) !== current.path) throw new GuideError('The guide URL has changed.')
    return { ...audit, stage: 'published', published, published_at: now }
  }
  if (action === 'unpublish' && current.published_at) {
    return { ...audit, stage: 'draft', published: null, published_at: null }
  }
  throw new GuideError('This action is unavailable at the current stage.')
}
