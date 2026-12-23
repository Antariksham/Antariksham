import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GuideError, parseGuide } from '../../missions/services/guideContent.ts'
import { buildGuides, guidePath, guideLinks } from '../../missions/services/missionGuides.ts'
import { indexMission } from '../../missions/services/missionExplorer.ts'
import { initialMissionGuides } from './initialMissionGuides.ts'
import { advanceGuide, checkCoverage, guideOptions, type GuideRecord } from './guideWorkflow.ts'

const now = '2090-01-01T00:00:00Z'
const today = now.slice(0, 10)
const copy = parseGuide(initialMissionGuides[0])
const current: GuideRecord = {
  draft: copy, stage: 'draft', published_at: null, path: guidePath(copy), revision: 2,
}
function entry(slug = 'example', agency = 'ISRO') {
  return indexMission({
    id: slug, slug, name: slug, status: 'upcoming', launch_date: '2090-03-04',
    mission_type: 'orbiter', featured: false, description: 'Example science mission',
    destination: 'Lunar south pole', timeline: [], featured_image: null,
    agency_id: 'agency', space_agencies: { short_name: agency, name: agency },
  })
}

test('the eight original imports keep their paths and satisfy publication requirements', () => {
  const paths = initialMissionGuides.map(item => guidePath(parseGuide(item)))
  assert.equal(new Set(paths).size, 8)
  assert.deepEqual(paths, initialMissionGuides.map(guidePath))
})

test('incomplete content is draft-only and unexpected properties are discarded', () => {
  const draft = { ...copy, intro: '', questions: [], further: ['', ''], privateNotes: 'not public', stage: 'published' }
  const parsed = parseGuide(draft, false)
  assert.ok(!('privateNotes' in parsed) && !('stage' in parsed))
  assert.throws(() => parseGuide(parsed), GuideError)
  assert.throws(() => parseGuide({ ...copy, title: ' ' }, false), GuideError)
  assert.throws(() => parseGuide({ ...copy, seoTitle: 'x'.repeat(101) }), GuideError)
})

test('only site paths and HTTPS reading links are accepted, even in drafts', () => {
  for (const url of ['javascript:alert(1)', '//example.org', 'http://example.org', '/\\example.org', 'https://user@example.org', '/\n/host']) {
    assert.throws(() => parseGuide({ ...copy, further: ['Read', url] }, false), GuideError)
  }
  for (const url of ['https://example.org/launch', '/missions#explorer']) {
    assert.equal(parseGuide({ ...copy, further: ['Read', url] }).further[1], url)
  }
})

test('review rejects invalid topics, generated years, missing answers and duplicate questions', () => {
  for (const patch of [
    { key: '../invalid' }, { kind: 'upcoming', year: '2090' }, { kind: 'compare', pair: ['a', 'a'] },
    { kind: 'compare', pair: ['a', 'b', 'c'] }, { questions: [copy.questions[0], copy.questions[0]] },
    { questions: [copy.questions[0], { question: 'Why?', answer: '' }] },
  ]) assert.throws(() => parseGuide({ ...copy, ...patch }), GuideError)
})

test('editor options come from the catalogue, including new agencies and normalized destinations', () => {
  const entries = [entry('one', 'New Agency'), entry('two', 'New Agency')]
  const options = guideOptions(entries)
  assert.deepEqual(options.agency, [{ value: 'new-agency', label: 'New Agency' }])
  assert.equal(options.destination[0].value, 'moon')
  assert.equal(options.compare.length, 2)
  const agency = parseGuide({ ...copy, key: 'new-agency' })
  checkCoverage(agency, entries, today)
  assert.throws(() => checkCoverage(copy, entries, today), GuideError)
  const comparison = parseGuide({ ...copy, kind: 'compare', pair: ['two', 'one'], featured: true })
  assert.throws(() => checkCoverage(comparison, entries.slice(1), today), GuideError)
  const guides = buildGuides(entries, today, [agency, comparison])
  assert.deepEqual(guides[0].cards.map(c => c.slug), ['two', 'one'])
  assert.equal(guideLinks(guides)[0].featured, true)
  assert.equal(guides[1].cards.length, 2)
  assert.deepEqual(buildGuides(entries, today, []), [])
})

test('a draft cannot publish directly and request text cannot replace reviewed copy', () => {
  assert.throws(() => advanceGuide('publish', current, copy, 'user', now), GuideError)
  assert.throws(() => advanceGuide('review', null, copy, 'user', now), GuideError)
  const staged = advanceGuide('review', current, null, 'user', now)
  assert.equal(staged.stage, 'review')
  assert.ok(!('published' in staged))
  const review = { ...current, stage: 'review' as const, revision: staged.revision }
  const patch = advanceGuide('publish', review, { title: 'Injected' }, 'user', now)
  assert.equal(patch.published?.title, copy.title)
  assert.equal(patch.revision, 4)
  assert.equal(patch.published_at, now)
  assert.equal(advanceGuide('return', review, null, 'user', now).stage, 'draft')
})

test('draft changes keep the public snapshot, unpublishing clears it and preserves the draft', () => {
  const live = { ...current, published_at: now, stage: 'published' as const, published: copy }
  const changes = advanceGuide('save', live, { ...copy, title: 'New title' }, 'editor', now)
  assert.equal(changes.stage, 'draft')
  assert.ok(!('published' in changes))
  assert.throws(() => advanceGuide('save', live, { ...copy, key: 'nasa' }, 'editor', now), GuideError)
  const result = { ...live, ...advanceGuide('unpublish', live, null, 'user', now) }
  assert.equal(result.published, null)
  assert.equal(result.published_at, null)
  assert.deepEqual(result.draft, copy)
})
