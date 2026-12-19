import { test } from 'node:test'
import assert from 'node:assert/strict'
import { articleListEntries, contentEntries } from './sitemap.ts'

const base = 'https://example.org'
const edit = '2026-01-04T02:00:00.000Z'
const publication = '2026-01-05T00:00:00.000Z'
const translationEdit = '2026-01-06T00:00:00.000Z'
const hindi = { language_code: 'hi', is_published: true, updated_at: translationEdit }
const row = { slug: 'moon', updated_at: edit, translations: [hindi] }

test('both article lists have reciprocal language links and no fabricated dates', () => {
  const entries = articleListEntries(base)
  const en = base + '/articles'
  const hi = base + '/hi/articles'
  assert.deepEqual(entries.map(e => e.url), [en, hi])
  for (const e of entries) {
    assert.deepEqual(e.alternates?.languages, { en, hi, 'x-default': en })
    assert.equal(e.lastModified, undefined)
  }
})

test('published translations pair detail URLs in each supported section', () => {
  for (const [section, segment] of [['articles', 'article'], ['missions', 'mission'], ['learn', 'learn']] as const) {
    const entries = contentEntries(base, section, [row])
    const en = base + '/' + segment + '/moon'
    const hi = base + '/hi/' + segment + '/moon'
    assert.deepEqual(entries.map(e => e.url), [en, hi])
    for (const e of entries) assert.deepEqual(e.alternates?.languages, { en, hi, 'x-default': en })
    assert.deepEqual(entries.map(e => e.lastModified), [edit, translationEdit])
  }
})

test('draft, missing or unsupported translations never advertise fallback URLs', () => {
  for (const translations of [undefined, [], [{ ...hindi, is_published: false }], [{ ...hindi, language_code: 'fr' }]]) {
    const entries = contentEntries(base, 'articles', [{ ...row, translations }])
    assert.deepEqual(entries.map(e => e.url), [base + '/article/moon'])
    assert.equal(entries[0].alternates, undefined)
  }
})

test('publication and later shared edits apply to both languages', () => {
  const article = { ...row, published_at: publication }
  const entries = contentEntries(base, 'articles', [article])
  assert.deepEqual(entries.map(e => e.lastModified), [publication, translationEdit])
  const later = '2026-01-07T00:00:00.000Z'
  const updated = contentEntries(base, 'articles', [{ ...article, updated_at: later }])
  assert.deepEqual(updated.map(e => e.lastModified), [later, later])
})

test('missing dates fall back to creation if available, otherwise omit lastmod', () => {
  const entries = contentEntries(base, 'learn', [
    { slug: 'a', updated_at: null, created_at: edit },
    { slug: 'b', updated_at: 'invalid' },
  ])
  assert.deepEqual(entries.map(e => e.lastModified), [edit, undefined])
})
