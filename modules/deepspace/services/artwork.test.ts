import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getDeepSpaceProbes } from './getDeepSpace.ts'
import { lucyArtwork, missionArt } from './artwork.ts'

test('six spacecraft have distinct agency URLs and gallery-only images stay out of the roster', () => {
  const tracked = getDeepSpaceProbes().probes.map(p => p.id)
  assert.deepEqual(tracked.filter(id => !missionArt[id]), ['lucy'])
  assert.equal(new Set(Object.values(missionArt).map(art => art?.src)).size, 8)
  assert.match(missionArt['voyager-2']!.src, /PIA26353\.jpg/)
  assert.match(missionArt['voyager-1']!.src, /Voyager_artist_concept/)
  assert.deepEqual(Object.keys(missionArt).filter(id => !tracked.includes(id)), ['osiris-rex', 'webb'])
  for (const item of Object.values(missionArt)) {
    assert.ok(item?.alt && item.source)
    assert.equal(new URL(item.src).protocol, 'https:')
    assert.ok(!item.src.includes('\\'))
  }
})

test('Lucy artwork requires a matching NASA gallery result and a secure URL', () => {
  const item = { title: 'Lucy spacecraft launch', description: 'Launch day', thumb: 'https://example.org/image',
    date: '', credit: 'NASA', center: '', id: '' }
  assert.equal(lucyArtwork([]), undefined)
  assert.equal(lucyArtwork([item, { ...item, title: 'Artist concept of a different spacecraft' }]), undefined)
  const match = { ...item, title: 'Lucy spacecraft artist concept' }
  assert.equal(lucyArtwork([{ ...match, thumb: 'http://example.org/bad' }]), undefined)
  assert.deepEqual(lucyArtwork([item, match]), { src: match.thumb, alt: match.title, source: 'NASA' })
})
