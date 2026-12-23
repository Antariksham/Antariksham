import { test } from 'node:test'
import assert from 'node:assert/strict'
import { displayTimeline, journeyStops, missionClock, similarMissions } from './missionDetail.ts'
import { emptyClassification } from './missionClassification.ts'
import { emptyLaunch } from './missionLaunch.ts'
import { emptyReview } from './missionReview.ts'
import { normalizeTimeline } from './missionTimeline.ts'
import { normalizeSpecifications, validateSpecifications } from './missionSpecifications.ts'
import { parseReports, publicReports, validateReports, MAX_REPORTS } from './missionReports.ts'
import { indexMission } from './missionExplorer.ts'

const report = { kind: 'finding' as const, title: 'First results', date: '2020-01-01', url: 'https://example.org/paper', summary: 'Result' }
const flight = {
  launch: { ...emptyLaunch(), time: '12:15 UTC', countdown: true }, launchDate: '2024-01-01',
  status: 'active' as const, reviewState: 'pending' as const, review: emptyReview(),
}

test('only reviewed scheduled times count down, elapsed time respects precision and flight state', () => {
  const planned = { ...flight, status: 'upcoming' as const, reviewState: 'reviewed' as const,
    review: { ...emptyReview(), schedule: 'confirmed' as const } }
  assert.deepEqual(missionClock(planned), { mode: 'countdown', target: Date.parse('2024-01-01T12:15Z') })
  assert.equal(missionClock({ ...planned, reviewState: 'due' }), null)
  assert.equal(missionClock({ ...planned, launch: { ...flight.launch, time: '12:15' } }), null)
  assert.equal(missionClock({ ...planned, review: emptyReview() }), null)
  assert.equal(missionClock(flight)?.mode, 'elapsed')
  assert.equal(missionClock({ ...flight, launch: emptyLaunch() })?.mode, 'days')
  assert.equal(missionClock({ ...flight, status: 'failed' }), null)
  assert.equal(missionClock({ ...flight, status: 'completed' }), null)
})

test('a schedule replaces stale launch precision without changing the original event', () => {
  const timeline = normalizeTimeline([{ eventType: 'Launch', title: 'Liftoff', date: '2025-04-20', time: '12:15', timezone: 'UTC' }])
  const m = { ...flight, timeline, status: 'upcoming' as const, launchLabel: 'Target 2030' }
  const events = displayTimeline(m)
  assert.equal(events.length, 1)
  assert.equal(events[0].date, 'Target 2030')
  assert.equal(events[0].time, '')
  assert.equal(timeline[0].time, '12:15')
  assert.equal(displayTimeline({ ...m, timeline: [] })[0].completed, false)
  assert.deepEqual(displayTimeline({ ...m, timeline: [], launchLabel: '' }), [])
})

test('route includes selected flight milestones in editorial order without treating other targets as stops', () => {
  const timeline = normalizeTimeline([
    { title: 'Vehicle testing' },
    { title: 'Gravity assist', eventType: 'Flyby', location: 'Mars', sourceUrl: report.url, notes: 'internal' },
    { title: 'Cancelled', status: 'cancelled', waypoint: true },
    { title: 'Contact', eventType: 'Docking', waypoint: false },
    { title: 'Insertion', waypoint: true, sourceUrl: 'javascript:bad' },
  ])
  const classification = { ...emptyClassification(), destinations: ['Moon — South Pole', 'Sun'] }
  const route = journeyStops({ ...flight, timeline, classification, launchLabel: 'Target 2030' })
  assert.deepEqual(route.map(s => s.name), ['Earth', 'Mars', 'Insertion', 'Moon — South Pole'])
  assert.equal(route[1].source, report.url)
  assert.equal(route[3].body?.id, 'moon')
  assert.doesNotMatch(JSON.stringify(route), /internal|javascript/)
})

test('reports require real dates, a title and HTTPS evidence', () => {
  assert.deepEqual(validateReports([report], report.date), [])
  for (const invalid of [
    { title: '  ' }, { url: 'http://example.org' }, { url: 'https://user@example.org' },
    { date: '2019-02-29' }, { date: '2021-01-01' }, { summary: 'x'.repeat(1201) },
  ]) assert.ok(validateReports([{ ...report, ...invalid }], report.date).length)
  assert.equal(parseReports([{ ...report, kind: 'toString' }]), null)
  assert.equal(parseReports(Array(MAX_REPORTS + 1).fill(report)), null)
  assert.equal(parseReports(['text']), null)
})

test('public entries sort by publication day and omit unsafe sources and unknown properties', () => {
  const rows = publicReports([{ ...report, notes: 'internal' }, { ...report, kind: 'update', date: '2021-01-01' }, { ...report, url: 'javascript:bad' }])
  assert.deepEqual(rows.map(r => r.kind), ['update', 'finding'])
  assert.deepEqual(rows[1], report)
  assert.deepEqual(publicReports(null), [])
})

test('instrument explanations are bound to names and removed along with the instrument', () => {
  const spec = normalizeSpecifications({ dimensions: ' 1 m ', propulsion: 'Electric', instruments: ['Camera'],
    instrumentNotes: { Camera: ' Images the ground ', Radar: 'Not present' } })
  assert.deepEqual(spec.instrumentNotes, { Camera: 'Images the ground' })
  assert.equal(spec.dimensions, '1 m')
  assert.equal(spec.propulsion, 'Electric')
  assert.ok(validateSpecifications({ ...spec, instrumentNotes: { Camera: 'x'.repeat(601) } }).length)
})

test('related missions prefer shared targets over status alone and exclude the current record', () => {
  const card = (id: string, destination: string) => indexMission({
    id, name: id, slug: id, status: 'active', mission_type: 'orbiter', featured: false, description: null,
    timeline: [], destination, agency_id: null, space_agencies: null, launch_date: null, featured_image: null,
  }).card
  const m = { id: 'self', classification: { ...emptyClassification(), destinations: ['Moon'] }, agency: null, status: 'active' as const }
  const related = similarMissions(m, [card('self', 'Moon'), card('other', 'Mars'), card('near', 'Lunar orbit')])
  assert.deepEqual(related.map(c => c.id), ['near', 'other'])
})
