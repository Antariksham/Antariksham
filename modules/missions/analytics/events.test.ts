import { test } from 'node:test'
import assert from 'node:assert/strict'
import { channel, readEvent, allowCollection, type MissionEvent } from './events.ts'
import { missionReport } from '../../admin/analytics/missionReport.ts'

const origin = 'https://news.example'
const event: MissionEvent = { path: '/missions/destination/moon', source: 'search', action: 'view' }

test('source classification never returns raw values or treats on-site links as arrivals', () => {
  for (const [referrer, medium, expected] of [
    ['https://www.google.co.in/search?q=private', '', 'search'],
    ['https://duckduckgo.com/?q=example', '', 'search'],
    ['https://t.co/example', '', 'social'],
    ['https://www.reddit.com/r/space', '', 'social'],
    ['https://google.com.example/secret', '', 'referral'],
    ['https://example.com/?q=private', '', 'referral'],
    [origin + '/article/space', 'organic', 'internal'],
    ['', 'Email', 'email'], ['', 'rss', 'feed'], ['', 'social', 'social'],
    ['', 'arbitrary', 'direct'], ['malformed', '', 'direct'],
  ]) assert.equal(channel(referrer, origin, medium), expected)
})

test('collection accepts small first-party JSON and respects browser opt-outs', () => {
  const base = { 'sec-fetch-site': 'same-origin', 'content-length': '100', 'content-type': 'application/json' }
  assert.equal(allowCollection(new Headers(base)), true)
  for (const [key, value] of [
    ['sec-fetch-site', 'cross-site'], ['sec-fetch-site', 'same-site'], ['content-length', '2048'],
    ['content-length', ''], ['content-type', 'text/plain'], ['dnt', '1'], ['sec-gpc', '1'],
    ['user-agent', 'Googlebot/2.1'], ['user-agent', 'Chrome-Lighthouse'],
  ]) assert.equal(allowCollection(new Headers({ ...base, [key]: value })), false)
})

test('event schema rejects query strings, identifiers, full URLs and arbitrary dimensions', () => {
  assert.deepEqual(readEvent(event), event)
  for (const bad of [
    null, {}, { ...event, visitor: 'user' }, { ...event, path: '/missions?q=private' },
    { ...event, path: '/missions#explorer' }, { ...event, path: origin + '/missions' },
    { ...event, action: '__proto__' }, { ...event, source: 'constructor' },
    { ...event, action: ['view'] }, { ...event, source: origin }, { ...event, path: 'a'.repeat(451) },
  ]) assert.equal(readEvent(bad), null)
})

test('only attributed views count as external arrivals and only guide links count toward guide clicks', () => {
  const report = missionReport([
    event, { ...event, source: 'social' }, { ...event, source: 'internal' }, { ...event, action: 'profile' },
    { ...event, path: '/missions', action: 'profile' }, { ...event, path: '/missions', source: 'direct' },
    { ...event, path: '/missions', action: 'share' }, { ...event, path: '/missions', action: 'copy' },
  ])
  assert.equal(report.external, 2)
  assert.equal(report.search, 1)
  assert.equal(report.views, 4)
  assert.equal(report.guideClicks, 1)
  assert.equal(report.total, 8)
  assert.equal(report.interactions.length, 3)
  assert.deepEqual(report.pages, [
    { path: event.path, external: 2, search: 1, views: 3, clicks: 1 },
    { path: '/missions', external: 0, search: 0, views: 1, clicks: 1 },
  ])
})

test('report handles an empty period and labels bounded data without losing totals', () => {
  assert.deepEqual(missionReport([]).pages, [])
  const data = Array.from({ length: 14 }, (_, i) => ({ ...event, path: '/mission/test-' + i }))
  const report = missionReport(data, true)
  assert.equal(report.views, 14)
  assert.equal(report.pages.length, 12)
  assert.equal(report.truncated, true)
})
