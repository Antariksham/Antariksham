import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardPath, comparisonPath, missionPrintCopy, printText, resolveComparison, shareSubject } from './missionShare.ts'
import { featuredGuides, guideFeed } from './guideFeed.ts'
import { buildShareTargets } from '../../articles/reader/shareLinks.ts'
import type { Guide } from './missionGuides.ts'
import type { ExplorerCard } from './explorerQuery.ts'

const site = { name: 'Science & Space', url: 'https://example.org' }
const cards = ['one', 'two', 'three', 'four'].map(slug => ({
  card: { slug, name: slug.toUpperCase(), agency: { shortName: 'Agency' }, destinations: ['Moon'], launchLabel: 'Unverified target 2095' } as ExplorerCard,
}))
const subject = '/missions/agency/example'
function guide(path: string, overrides: Partial<Guide> = {}): Guide {
  return {
    kind: 'agency', title: 'Science & Space', intro: 'What is <science>?', featured: true,
    publishedAt: '2026-09-21T12:00:00Z', indexable: true, path, ...overrides,
  } as Guide
}

test('share cards link to known public route shapes and preserve the selected language', () => {
  assert.deepEqual(shareSubject('/hi/mission/one'), { kind: 'mission', slug: 'one', hindi: true })
  for (const path of [subject, '/missions/destination/moon', '/missions/compare/one-vs-two', '/missions/upcoming', '/missions/upcoming/2092']) {
    assert.deepEqual(shareSubject(path), { kind: 'guide' })
    assert.equal(new URL(cardPath(path), site.url).searchParams.get('path'), path)
  }
  assert.equal(new URL(cardPath(subject, 'story'), site.url).searchParams.get('format'), 'story')
})

test('card subject parsing rejects arbitrary URLs, private paths and malformed comparisons', () => {
  for (const path of ['', '/admin/mission-guides', 'https://example.org', '//example.org', '/mission/../secret',
    '/mission/one#overview', '/missions/agency/test?draft=true', '/missions/compare/a/b',
    '/missions?compare=a%2Cb&q=private', '/missions?compare=a%2Ca', '/missions?compare=a',
    comparisonPath(['a', 'b', 'c', 'd', 'e']), '/mission/' + 'a'.repeat(201)]) {
    assert.equal(shareSubject(path), null, path)
  }
})

test('comparison artwork uses complete catalogue matches in reader order', () => {
  const slugs = ['two', 'one', 'four', 'three']
  const copy = resolveComparison(slugs, cards)!
  assert.equal(copy.title, 'TWO vs ONE vs FOUR vs THREE')
  assert.equal(copy.count, 4)
  assert.equal(new URL(cardPath(copy.path), site.url).searchParams.get('path'), copy.path)
  assert.deepEqual(shareSubject(copy.path), { kind: 'comparison', slugs })
  for (const ids of [['one'], ['two', 'two'], ['one', 'missing']]) assert.equal(resolveComparison(ids, cards), null)
})

test('mission artwork carries agency and destination without leaking unreviewed dates', () => {
  const copy = missionPrintCopy(cards[0].card, '/hi/mission/one')
  assert.match(copy.label, /Hindi/)
  assert.match(copy.detail, /Agency.*Moon/)
  assert.doesNotMatch(JSON.stringify(copy), /2095/)
  assert.equal(printText('चंद्रयान', 40, 'Mission'), 'Mission')
  assert.equal(printText('A'.repeat(300), 70, 'Mission').length, 70)
})

test('social intent links preserve campaign-free comparison URLs through encoding', () => {
  const url = site.url + comparisonPath(['one', 'two'])
  const targets = buildShareTargets({ url, title: 'Science & Space' })
  const wa = targets.find(t => t.key === 'whatsapp')!
  assert.equal(new URL(wa.href).searchParams.get('text'), 'Science & Space ' + url)
  const x = targets.find(t => t.key === 'x')!
  assert.equal(new URL(x.href).searchParams.get('url'), url)
})

test('RSS feed escapes XML and sorts by publication rather than draft updates', () => {
  const feed = guideFeed([guide('/old'), guide('/latest', { title: 'New \u0000 <guide> 🚀', publishedAt: '2026-09-22T11:00:00Z' })], site)
  assert.match(feed, /Science &amp; Space/)
  assert.match(feed, /New  &lt;guide&gt; 🚀/)
  assert.match(feed, /Tue, 22 Sep 2026 11:00:00 GMT/)
  assert.ok(feed.indexOf('/latest') < feed.indexOf('/old'))
  assert.match(feed, /<guid isPermaLink="true">https:\/\/example.org\/old<\/guid>/)
})

test('only eligible editorial guides enter distribution and homepage placement is opt-in', () => {
  const list = [
    guide('/thin', { indexable: false }), guide('/year', { kind: 'upcoming', year: '2095' }),
    guide('/regular', { featured: false }), guide('/one'), guide('/two'), guide('/three'), guide('/four'),
  ]
  assert.deepEqual(featuredGuides(list).map(g => g.path), ['/one', '/two', '/three'])
  const feed = guideFeed([...list, guide('/undated', { publishedAt: undefined })], site)
  assert.doesNotMatch(feed, /\/thin|\/year|\/undated/)
  assert.match(feed, /\/regular/)
  assert.doesNotMatch(guideFeed([], site), /<item>/)
})

test('RSS is bounded to thirty recent guides', () => {
  const list = Array.from({ length: 40 }, (_, i) => guide('/test-' + i))
  assert.equal(guideFeed(list, site).match(/<item>/g)?.length, 30)
})
