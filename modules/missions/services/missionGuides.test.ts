import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexMission, type CatalogueRow } from './missionExplorer.ts'
import { emptyReview } from './missionReview.ts'
import { initialMissionGuides as guideContent } from '../../admin/services/initialMissionGuides.ts'
import { buildGuides, guideLinks, guidePath, guideQuality, missionQuestions } from './missionGuides.ts'
import { faqSchema } from '../../seo/jsonLd.ts'
import type { Mission } from '@/types/mission'

const today = '2090-07-10'
const review = {
  ...emptyReview(), schedule: 'confirmed' as const, reviewedOn: '2020-01-01', nextReviewOn: '2099-01-01',
  sources: [{ title: 'Mission statement', url: 'https://example.org/mission', primary: true }],
}

function entry(slug: string, patch: Partial<CatalogueRow> = {}) {
  return indexMission({
    id: slug, slug, name: slug, status: 'upcoming', launch_date: '2090-10-19', mission_type: 'orbiter',
    featured: false, description: 'Sample mission description.', destination: 'Lunar south pole',
    agency_id: 'isro', space_agencies: { short_name: 'ISRO', name: 'Indian Space Research Organisation' },
    timeline: [], featured_image: null, review, ...patch,
  })
}

test('guide URLs are distinct and only authored subject guides match populated groups', () => {
  assert.equal(new Set(guideContent.map(guidePath)).size, guideContent.length)
  const one = entry('sample')
  const guides = buildGuides([one], today, guideContent)
  assert.deepEqual(guides.map(g => g.path), ['/missions/agency/isro', '/missions/destination/moon', '/missions/upcoming', '/missions/upcoming/2090'])
  assert.equal(guideLinks(guides, 'missing').length, 0)
  assert.deepEqual(buildGuides([], today, guideContent), [])
  const withoutSchedule = guideContent.filter(copy => copy.kind !== 'upcoming')
  assert.ok(buildGuides([one], today, withoutSchedule).every(g => g.kind !== 'upcoming'))
  assert.ok(guides[0].indexable)
})

test('a comparison requires both records and keeps editorial order across catalogue changes', () => {
  const a = entry('mars-sample-return')
  const b = entry('chandrayaan-4')
  const compare = buildGuides([a, b, entry('extra')], today, guideContent).filter(g => g.kind === 'compare')
  assert.equal(compare.length, 1)
  assert.equal(compare[0].path, '/missions/compare/chandrayaan-4-vs-mars-sample-return')
  assert.deepEqual(compare[0].cards.map(c => c.slug), [b.card.slug, a.card.slug])
  assert.equal(buildGuides([a], today, guideContent).some(g => g.kind === 'compare'), false)
})

test('reviewed future targets preserve year and month precision and are sorted', () => {
  const month = entry('Partial month launch', { launch_date: null, review: { ...review, schedule: 'month', target: '2090-07' } })
  const year = entry('Partial year launch', { launch_date: null, review: { ...review, schedule: 'year', target: '2090' } })
  const guide = buildGuides([entry('October launch'), month, year], today, guideContent).find(g => g.path.endsWith('/2090'))!
  assert.ok(guide.indexable)
  assert.deepEqual(guide.cards.map(c => c.launchLabel), ['Target 2090', 'Target July 2090', 'Confirmed · October 19, 2090'])
  assert.doesNotMatch(JSON.stringify(guide.questions), /January 1/)
})

test('no year page for stale, past, unspecified, cancelled or already flown missions', () => {
  const guides = buildGuides([
    entry('Past', { launch_date: '2090-07-09' }),
    entry('Old', { review: { ...review, nextReviewOn: '2020-01-02' } }),
    entry('Unconfirmed', { review: emptyReview() }),
    entry('Past month', { launch_date: null, review: { ...review, schedule: 'month', target: '2090-06' } }),
    entry('Cancelled', { status: 'cancelled' }), entry('In orbit', { status: 'active' }),
    entry('Launched', { launch: { success: 'success' } }),
  ], today, guideContent)
  assert.equal(guides.some(g => g.path.includes('upcoming/')), false)
  const pending = guides.find(g => g.path === '/missions/upcoming')!
  assert.equal(pending.cards.length, 4)
  assert.ok(pending.cards.every(c => !c.launchLabel?.includes('2090')))
})

test('a thin annual list stays out of the sitemap and low-quality copy fails checks', () => {
  const one = entry('Mission')
  assert.equal(buildGuides([one], today, guideContent).find(g => g.path.endsWith('/2090'))?.indexable, false)
  assert.equal(guideQuality({ ...guideContent[0], questions: [] }, [one.card]).score, 4)
  assert.equal(guideQuality(guideContent[0], [one.card, one.card]).indexable, false)
  assert.equal(guideQuality(guideContent[0], [{ ...one.card, description: '' }]).indexable, false)
})

test('visible FAQ data is the same as the schema and never promotes an unverified target', () => {
  const candidate = { ...entry('Test').card, review, reviewState: 'reviewed', identity: {}, collaborators: [], specifications: { instruments: [] } } as unknown as Mission
  const questions = missionQuestions(candidate, today)
  assert.match(questions[0].answer, /October 19, 2090/)
  assert.doesNotMatch(missionQuestions({ ...candidate, reviewState: 'due' }, today)[0].answer, /2090/)
  assert.doesNotMatch(missionQuestions(candidate, '2091-01-01')[0].answer, /2090/)
  assert.deepEqual(faqSchema(questions)?.mainEntity, questions.map(q => ({
    '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: q.answer },
  })))
  assert.equal(faqSchema([]), null)
})
