import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCrewLoader, parseCrew } from './crew.ts'

const member = { name: ' Lee Park ', iss: true, agency: 'NASA', position: 'Flight Engineer', spacecraft: 'Dragon' }
const source = 'https://example.org/crew'
const hour = 3_600_000

test('only ISS members count, regardless of the global people count and vehicle', () => {
  assert.deepEqual(parseCrew({ number: 4, people: [
    { name: 'Elsewhere', iss: false }, { name: 'Unknown', iss: 'true' },
    member, { name: 'Not assigned', spacecraft: 'Dragon' },
  ] }), [{ name: 'Lee Park', craft: 'ISS', agency: 'NASA', role: 'Flight Engineer', spacecraft: 'Dragon' }])
})

test('ignores empty and duplicate names and tolerates absent optional attributes', () => {
  const list = parseCrew({ people: [null, {}, { name: '  ', iss: true }, member,
    { ...member, name: 'lee park' }, { name: 'Álex', iss: true, agency: 1 }] })
  assert.deepEqual(list.map(m => m.name), ['Lee Park', 'Álex'])
  assert.equal(list[1].agency, undefined)
})

test('malformed feeds and feeds without ISS assignments yield no roster', () => {
  for (const data of [null, {}, { people: 4 }, { people: [] }, { people: [{ name: 'Other', iss: false }] }]) {
    assert.deepEqual(parseCrew(data), [])
  }
})

test('coalesces concurrent reads and picks up a rotation after one hour', async () => {
  let time = 0
  let requests = 0
  const load = createCrewLoader(source, async () => {
    requests++
    return Response.json({ people: [requests === 1 ? member : { ...member, name: 'Next Crew' }] })
  }, () => time)
  const [a, b] = await Promise.all([load(), load()])
  assert.deepEqual(a, b)
  assert.equal(a.crewStatus, 'fresh')
  time = hour - 1
  assert.deepEqual(await load(), a)
  assert.equal(requests, 1)
  time = hour
  assert.equal((await load()).crew[0].name, 'Next Crew')
  assert.equal(requests, 2)
})

test('a failed refresh keeps the original check time, backs off and expires at 24 hours', async () => {
  let time = 0
  let requests = 0
  const load = createCrewLoader(source, async () => {
    requests++
    return Response.json({ people: time ? [] : [member] })
  }, () => time)
  const initial = await load()
  time = hour
  const stale = await load()
  assert.deepEqual(stale, { ...initial, crewStatus: 'stale' })
  time += 60_000
  await load()
  assert.equal(requests, 2)
  time = 24 * hour
  assert.deepEqual(await load(), { crew: [], crewStatus: 'unavailable', crewCheckedAt: null })
})

test('recovers from HTTP errors, invalid JSON and timeouts without a fake crew', async () => {
  let time = 0
  const load = createCrewLoader(source, async (_url, init) => {
    assert.ok(init?.signal)
    if (!time) return new Response('offline', { status: 503 })
    if (time === 300_000) return new Response('invalid')
    if (time === 600_000) throw new Error('timeout')
    return Response.json({ people: [member] })
  }, () => time)
  for (time = 0; time < 900_000; time += 300_000) {
    assert.equal((await load()).crewStatus, 'unavailable')
  }
  assert.equal((await load()).crewStatus, 'fresh')
})
