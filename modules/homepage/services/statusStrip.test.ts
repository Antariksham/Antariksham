import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readIssSpeed, readProbeStatus } from './statusStrip.ts'

const voyager = { id: 'voyager-1', distanceFromSun: 172.678, velocity: 16.9, liveData: true }

test('ISS speed comes from position and is already in km/h', () => {
  assert.equal(readIssSpeed({ position: { velocity: 27593.8 }, crew: [] }), '27,594 km/h')
  assert.equal(readIssSpeed({ velocity: 27600 }), null)
})

test('invalid speeds never become live readings', () => {
  for (const velocity of [undefined, null, '27594', 0, -1, NaN, Infinity]) {
    assert.equal(readIssSpeed({ position: { velocity } }), null)
  }
})

test('counts the full roster and finds Voyager by id, converting solar AU to billion km', () => {
  const probes = ['voyager-2', 'parker-solar-probe', 'lucy', 'europa-clipper', 'new-horizons', 'juice']
    .map(id => ({ id }))
  assert.deepEqual(readProbeStatus({ probes: [...probes, voyager] }), {
    count: '7 Probes',
    voyager: { value: '25.8 billion km', sub: 'From Sun · 16.9 km/s' },
  })
})

test('a missing Voyager or invalid distance does not hide the roster', () => {
  for (const probe of [{ id: 'juice' }, { ...voyager, distanceFromSun: NaN }, { ...voyager, distanceFromSun: -1 }]) {
    assert.deepEqual(readProbeStatus({ probes: [null, probe, {}] }), { count: '1 Probe', voyager: null })
  }
})

test('static or unconfirmed Voyager data is labelled as an estimate', () => {
  for (const liveData of [false, undefined]) {
    assert.equal(readProbeStatus({ probes: [{ ...voyager, liveData }] })?.voyager?.sub, 'From Sun · Estimate')
  }
  assert.equal(readProbeStatus({ probes: [{ ...voyager, velocity: null }] })?.voyager?.sub, 'From Sun')
})

test('unavailable or malformed responses stay neutral', () => {
  for (const payload of [null, {}, { error: 'offline' }, { probes: [] }, { probes: [null, {}] }]) {
    assert.equal(readProbeStatus(payload), null)
    assert.equal(readIssSpeed(payload), null)
  }
})
