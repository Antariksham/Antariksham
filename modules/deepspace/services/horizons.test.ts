import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatSignalDelay, sourceLabel } from './display.ts'
import { getDeepSpaceProbes, loadDeepSpace } from './getDeepSpace.ts'
import { lightHours, measurements, parseVector, vectorUrl } from './horizons.ts'

const earth = { x: 1, y: 0, z: 0, vx: 0, vy: 0.017, vz: 0 }
const jd = 2451544.5

function row(components: string, time = jd) {
  return 'Output units    : AU-D\r\n$$SOE\r\n' + time + ', A.D. 2000-Jan-01 00:00:00.0000, ' + components + ',\r\n$$EOE'
}

test('equal solar distances allow different Earth ranges, including out of the ecliptic', () => {
  for (const [x, y, z, expected] of [[-1, 0, 0, 2], [0, 1, 0, Math.SQRT2], [0, 0, -1, Math.SQRT2]]) {
    const result = measurements({ ...earth, x, y, z }, earth)
    assert.equal(result.distanceFromSun, 1)
    assert.equal(result.distanceFromEarth, expected)
  }
})

test('light time uses full Earth range and heliocentric speed uses all velocity components', () => {
  const data = measurements({ ...earth, x: 2, vx: -0.003, vy: 0, vz: 0.004 }, earth)
  assert.ok(Math.abs(data.signalDelay * 3600 - 499.004783836) < 1e-8)
  assert.ok(Math.abs(data.velocity - 8.657284184) < 1e-8)
  assert.equal(data.distanceFromSun, 2)
})

test('Horizons single-epoch row reproduces the published solar range of Ceres', () => {
  // First six state components and RG from Astroquery's saved Horizons
  // response astroquery/jplhorizons/tests/data/ceres_vectors_single.txt.
  const state = parseVector(row('-2.377530298472460E+00, 8.007772252240262E-01, 4.628376138999674E-01, -3.605422185454561E-03, -1.057883338099071E-02, 3.379790360574805E-04'), jd)
  assert.ok(state)
  assert.ok(Math.abs(measurements(state, earth).distanceFromSun - 2.551100378548960) < 1e-12)
  assert.ok(state.vx < 0 && state.vz > 0)
})

test('reject mismatched epochs, wrong units, truncated or invalid state vectors', () => {
  const valid = row('1,2,3,4,5,6')
  for (const input of [null, {}, 'API error', valid.replace('AU-D', 'KM-S'),
    valid.replace('$$EOE', ''), row('1,2,3,4,5'), row('1,,3,4,5,6'), row('0,0,0,1,2,3'),
    row('1,2,3,4,5,1E999'), row('1,2,3,4,5,6\n1,2,3,4,5,6')]) {
    assert.equal(parseVector(input, jd), null)
  }
  assert.equal(parseVector(valid, jd + 1 / 86400), null)
})

test('request one geometric heliocentric vector in AU and days at a UT Julian date', () => {
  const params = new URL(vectorUrl('-31', jd)).searchParams
  for (const [key, value] of Object.entries({
    COMMAND: '-31', CENTER: '500@10', TLIST: String(jd), TIME_TYPE: 'UT',
    OUT_UNITS: 'AU-D', VEC_TABLE: '2', VEC_CORR: 'NONE', CSV_FORMAT: 'YES',
  })) assert.equal(params.get(key), "'" + value + "'")
})

test('one Earth lookup serves all seven probes, with per-probe fallback and a shared epoch', async () => {
  const calls: string[] = []
  const probes = await loadDeepSpace(Date.parse('2000-01-01T00:00:44Z'), async url => {
    const id = new URL(String(url)).searchParams.get('COMMAND')!.replaceAll("'", '')
    calls.push(id)
    if (id === '-32') return new Response('', { status: 503 })
    if (id === '-96') return Response.json({ error: 'no ephemeris' })
    return Response.json({ result: row(id === '399' ? '1,0,0,0,0.017,0' : '1,-3,4,0,0.01,0') })
  })
  assert.deepEqual(calls, ['399', '-31', '-32', '-96', '-159', '-49', '-98', '-28'])
  assert.equal(probes.length, 7)
  assert.equal(probes.filter(p => p.liveData).length, 5)
  assert.equal(probes[0].distanceFromEarth, 5)
  assert.equal(probes[0].lastUpdated, '2000-01-01T00:00:00.000Z')
  assert.match(sourceLabel(probes[0]), /Horizons.*2000/)
  assert.deepEqual(probes[1], getDeepSpaceProbes().probes[1])
  assert.match(sourceLabel(probes[2]), /estimate/)
})

test('Earth lookup failure returns dated references with internally consistent light times', async () => {
  let calls = 0
  const probes = await loadDeepSpace(Date.now(), async () => { calls++; throw new Error('offline') })
  assert.equal(calls, 1)
  assert.deepEqual(probes, getDeepSpaceProbes().probes)
  for (const probe of probes) {
    assert.equal(probe.liveData, false)
    assert.equal(probe.signalDelay, lightHours(probe.distanceFromEarth))
    assert.match(probe.lastUpdated, /^2026-05/)
  }
})

test('delay formatting carries rounded seconds and minutes across boundaries', () => {
  assert.equal(formatSignalDelay(59.9 / 3600), '1 min')
  assert.equal(formatSignalDelay(lightHours(1)), '8 min 19 sec')
  assert.equal(formatSignalDelay(23.9999), '24 hr')
})
