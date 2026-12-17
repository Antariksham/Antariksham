import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchApods, normalizeApod } from './apodFeed.ts'
import { getAPOD } from './getAPOD.ts'
import { getApodWindow } from './getApodArchive.ts'
import { isIsoDate, slimApodResponse } from './apodArchive.ts'

// Reduced from NASA's APOD Basic example in nasa/apod-api issue #179.
const article = 'https://science.nasa.gov/image-article/apod-2026-september-30-arp-78/'
const image = 'https://assets.science.nasa.gov/dynamicimage/assets/NGC772.jpg?w=1772&h=1182'
const entry = {
  date: '2026-09-30', media_type: 'image', title: 'Arp 78 &amp; Aries',
  url: article, permalink: article, hdurl: image,
  explanation: '<strong>Explanation:</strong> A <a href="/">spiral</a> galaxy&#039;s arms.',
  credit: '<a href="/">Robert Eder</a>', basic_html: '<html></html>',
}

test('APOD Basic separates article and image, decodes markup and drops the full document', () => {
  const post = normalizeApod(entry)!
  assert.equal(post.url, image)
  assert.equal(post.title, 'Arp 78 & Aries')
  assert.equal(post.explanation, "A spiral galaxy's arms.")
  assert.equal(post.copyright, 'Robert Eder')
  assert.ok(!('basic_html' in post))
  const [item] = slimApodResponse([post])
  assert.equal(item.sourceUrl, article)
  assert.equal(item.thumb, image)
})

test('invalid rows and article-only images cannot become broken pictures', () => {
  assert.equal(isIsoDate('2026-02-30'), false)
  assert.equal(normalizeApod(null), null)
  assert.equal(normalizeApod({ ...entry, hdurl: article }), null)
  assert.equal(normalizeApod({ ...entry, hdurl: 'javascript:bad()' }), null)
  assert.equal(normalizeApod({ ...entry, hdurl: '', basic_html: '<img src="/apod.jpg">' })?.url,
    'https://science.nasa.gov/apod.jpg')
})

test('video uses the MP4 source even without a poster, keeping the day in the archive', () => {
  const url = 'https://assets.science.nasa.gov/iss.mp4'
  const post = normalizeApod({ ...entry, hdurl: '', media_type: 'video',
    basic_html: `<video><source src="${url}"></video>` })!
  assert.equal(post.url, url)
  assert.equal(post.playback, 'file')
  const [item] = slimApodResponse(post)
  assert.equal(item.thumb, '')
  assert.equal(item.sourceUrl, article)
})

test('iframe embeds are restricted to recognized players, with the still reserved for the archive', () => {
  const video = (src: string) => normalizeApod({ ...entry, media_type: 'iframe',
    basic_html: `<iframe src="${src}"></iframe>` })!
  const post = video('https://www.youtube.com/embed/abcdef')
  assert.equal(post.playback, 'embed')
  assert.equal(post.media_type, 'video')
  assert.equal(slimApodResponse(post)[0].thumb, image)
  const blocked = video('https://www.youtube.com.example.org/embed/abcdef')
  assert.equal(blocked.playback, 'link')
  assert.equal(blocked.url, article)
})

test('daily and sync use the public list endpoint, preserving fresh sync requests', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([entry]))
  const daily = await getAPOD()
  const [sync] = await fetchApods(undefined, true)
  assert.equal(daily?.url, image)
  assert.equal(daily?.sourceUrl, article)
  assert.equal(sync.url, daily?.url)
  const [dailyCall, syncCall] = fetch.mock.calls
  assert.equal(String(dailyCall.arguments[0]), 'https://science.nasa.gov/wp-json/wp/v2/apod-basic?per_page=1')
  assert.equal(dailyCall.arguments[1].next.revalidate, 3600)
  assert.equal(syncCall.arguments[1].cache, 'no-store')
})

test('range windows split at 25 days and handle inclusive date codes across year boundaries', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url: URL) => {
    const date = url.searchParams.get('date_from') === '991231' ? '1999-12-31' : '2000-01-25'
    return Response.json([{ ...entry, date }, { ...entry, date }, null])
  })
  const items = await getApodWindow({ start: '1999-12-31', end: '2000-01-25' })
  assert.deepEqual(items.map(i => i.date), ['2000-01-25', '1999-12-31'])
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0].search), [
    '?per_page=25&date_from=991231&date_to=000124',
    '?per_page=25&date_from=000125&date_to=000125',
  ])
})

test('open windows omit date_to, upstream failures propagate, and very wide windows are blocked', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
  await assert.rejects(fetchApods({ start: new Date().toISOString().slice(0, 10), end: null }), /503/)
  assert.equal(fetch.mock.calls[0].arguments[0].searchParams.has('date_to'), false)
  await assert.rejects(fetchApods({ start: '1995-06-16', end: '2020-01-01' }), /too wide/)
  assert.equal(fetch.mock.calls.length, 1)
})
