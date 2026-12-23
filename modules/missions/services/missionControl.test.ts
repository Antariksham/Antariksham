import { test } from 'node:test'
import assert from 'node:assert/strict'
import { missionOverview, spotlightMissions, type OverviewRow } from './missionControl.ts'
import { emptyReview } from './missionReview.ts'
import type { MissionCard } from '@/types/mission'

const today = '2030-04-01'
const review = {
  ...emptyReview(), reviewedOn: '2030-03-28', nextReviewOn: '2030-04-10',
  sources: [{ title: 'Flight plan', url: 'https://example.org/flight', primary: true }],
}
function row(overrides: Partial<OverviewRow> = {}): OverviewRow {
  return {
    slug: 'probe', name: 'Probe', status: 'active', agency_id: 'one',
    launch_date: null, review, timeline: [], ...overrides,
  }
}

test('totals include every status and count each known lead agency once', () => {
  const rows = Array.from({ length: 14 }, (_, i) => row({ slug: String(i) }))
  rows.push(row({ status: 'upcoming', agency_id: 'two' }), row({ status: 'cancelled', agency_id: null }))
  assert.deepEqual(missionOverview(rows, today), { total: 16, active: 14, upcoming: 1, agencies: 2, milestones: [] })
  assert.equal(missionOverview([], today).total, 0)
})

test('only upcoming, reviewed events with valid calendar dates are eligible', () => {
  const event = { date: today, title: 'Flyby', status: 'upcoming' }
  const timeline = [event, event, { ...event, date: '2030-03-31' }, { ...event, date: '2030-04-31' },
    { ...event, date: '2031' }, { ...event, title: '' }, { ...event, title: 'Old', status: 'completed' },
    { ...event, title: 'Wait', status: 'delayed' }, { ...event, title: 'Cancelled', status: 'cancelled' }]
  for (const overrides of [{ review: null }, { review: { ...review, nextReviewOn: today } },
    { status: 'failed' as const }, { status: 'completed' as const }, { status: 'cancelled' as const }]) {
    assert.deepEqual(missionOverview([row({ timeline, ...overrides })], today).milestones, [])
  }
  assert.deepEqual(missionOverview([row({ timeline })], today).milestones,
    [{ slug: 'probe', mission: 'Probe', date: today, title: 'Flyby' }])
})

test('rank the next three milestones across missions, honour launch precision and ignore duplicate liftoff entries', () => {
  const launch = row({ status: 'upcoming', launch_date: '2030-04-03T00:00:00Z',
    review: { ...review, schedule: 'confirmed' },
    timeline: [{ date: today, title: 'Launch' }, { date: today, title: 'Older target', eventType: 'Launch' }] })
  const probe = row({ slug: 'second', timeline: [
    { date: '2030-06-01', title: 'Landing' }, { date: '2030-04-02', title: 'Approach' },
  ] })
  const estimated = row({ slug: 'third', status: 'in-development', launch_date: '2030-04-04', review: { ...review, schedule: 'estimated' } })
  const partial = row({ status: 'upcoming', review: { ...review, schedule: 'month', target: '2030-04' } })
  assert.deepEqual(missionOverview([launch, probe, estimated, partial], today).milestones.map(m => m.title),
    ['Approach', 'Scheduled launch', 'Estimated launch'])
})

test('spotlight honours the editorial choice, deduplicates and handles a sparse catalogue', () => {
  const card = (id: string, status: MissionCard['status']): MissionCard => ({
    id, slug: id, name: id, status, launchDate: null, missionType: 'robotic', featuredImage: null,
    destination: null, description: '', agency: null,
  })
  const featured = card('featured', 'in-development')
  const active = card('active', 'active')
  const rest = ['a', 'b', 'c'].map(id => card(id, 'upcoming'))
  assert.deepEqual(spotlightMissions([featured], [...rest, featured, active]), [featured, active, ...rest.slice(0, 2)])
  assert.deepEqual(spotlightMissions([], [active]), [active])
  assert.deepEqual(spotlightMissions([], []), [])
})
