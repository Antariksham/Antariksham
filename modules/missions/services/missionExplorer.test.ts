import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexMission, explore, type CatalogueRow } from './missionExplorer.ts'
import { comparisonSlugs, DEFAULT_QUERY, queryParams, readQuery } from './explorerQuery.ts'
import { emptyReview } from './missionReview.ts'

function row(id: string, overrides: Partial<CatalogueRow> = {}): CatalogueRow {
  return {
    id, slug: id, name: id, status: 'active', mission_type: 'robotic',
    featured: false, featured_image: null, destination: null, agency_id: null,
    description: '', timeline: [], launch_date: null, space_agencies: null, ...overrides,
  }
}
const entries = [
  row('sample', {
    name: 'Chandrayaan-4', status: 'in-development', mission_type: 'sample-return',
    destination: 'Moon — South Pole', space_agencies: { short_name: 'ISRO', name: 'Indian Space Research Organisation' },
    review: { ...emptyReview(), schedule: 'year', target: '2032' },
  }),
  row('clipper', {
    name: 'Europa Clipper', destination: 'Jupiter — Europa', launch_date: '2024-10-14T00:00:00Z',
    classification: { types: ['orbiter', 'planetary-science'], destinations: ['Europa', 'Jupiter', 'Mars'] },
    space_agencies: { short_name: 'NASA', name: 'National Aeronautics and Space Administration' },
    launch: { success: 'success', rocket: 'Falcon Heavy' }, specifications: { instruments: ['E-THEMIS'] },
  }),
  row('webb', {
    name: 'James Webb Space Telescope', mission_type: 'telescope',
    identity: { acronym: 'JWST', alias: 'Next Generation Space Telescope', objective: 'Map early galaxies' },
    specifications: { spacecraftName: 'Observatory' }, launch_date: '2021-12-25',
  }),
  row('pending', { description: 'Mission inspired by JWST', launch_date: null }),
].map(indexMission)

function find(input: string) {
  const params = new URLSearchParams(input)
  return explore(entries, readQuery(params), comparisonSlugs(params))
}

test('word order, punctuation, agency names, acronyms, aliases and instruments are searchable', () => {
  for (const [q, expected] of [
    ['lunar ISRO 4', 'sample'], ['chandrayaan 4', 'sample'], ['organisation lunar', 'sample'],
    ['themis falcon','clipper'], ['JWST','webb'], ['next generation', 'webb'], ['early galaxies observatory', 'webb'],
  ]) assert.equal(find('q=' + q).missions[0].slug, expected)
  assert.equal(find('q=ISRO europa').total, 0)
})

test('multiple destinations are grouped by body and counted once per mission', () => {
  assert.equal(find('destination=jupiter').total, 1)
  assert.equal(find('destination=mars').missions[0].slug, 'clipper')
  assert.equal(find('destination=moon').facets.destination.find(o => o.label === 'Jupiter')?.count, 1)
  assert.equal(find('agency=ISRO&destination=mars').total, 0)
  assert.deepEqual(find('agency=ISRO&destination=mars').facets.destination.map(o => o.value), ['moon'])
})

test('combined filters apply to secondary types, legacy types and schedule precision', () => {
  const result = find('type=planetary-science&year=2024&agency=NASA&status=active&outcome=success&review=pending')
  assert.equal(result.total, 1)
  assert.equal(result.missions[0].specs.launchVehicle, 'Falcon Heavy')
  assert.equal(find('type=space-telescope').missions[0].slug, 'webb')
  const target = find('year=2032').missions[0]
  assert.equal(target.launchLabel, 'Target 2032')
  assert.equal(target.launchDate, null)
  assert.equal(find('review=reviewed').total, 0)
})

test('timeline orders across years with unknown dates last and deterministic pagination', () => {
  assert.deepEqual(find('view=timeline&sort=oldest').missions.map(m => m.slug), ['webb', 'clipper', 'sample', 'pending'])
  assert.deepEqual(find('view=timeline&sort=name').missions.map(m => m.slug), ['sample', 'clipper', 'webb', 'pending'])
  const many = Array.from({length: 28}, (_, i) => indexMission(row('test-' + i, {name: 'Tie'})))
  const pages = [1, 2, 3].flatMap(page => explore(many, DEFAULT_QUERY, [], page).missions)
  assert.equal(new Set(pages.map(m => m.slug)).size, 28)
  assert.equal(explore(many, { ...DEFAULT_QUERY, q: 'test 27' }, [], 1).missions[0].slug, 'test-27')
})

test('links round-trip Unicode, reject unsupported modes, and cap distinct comparison slugs', () => {
  const params = queryParams({ ...DEFAULT_QUERY, q: 'चंद्र & Moon', agency: 'A + B', view: 'list', sort: 'name' })
  assert.equal(readQuery(params).q, 'चंद्र & Moon')
  assert.equal(readQuery(params).agency, 'A + B')
  assert.deepEqual(readQuery(new URLSearchParams('status=invalid&view=bad&sort=bad')), DEFAULT_QUERY)
  assert.deepEqual(comparisonSlugs(new URLSearchParams('compare=one,two,one,,three,four,five')), ['one','two','three','four'])
  const r = find('status=in-development&compare=webb,missing,sample,webb')
  assert.equal(r.total, 1)
  assert.deepEqual(r.selected.map(m => m.slug), ['webb', 'sample'])
})

test('only comparison and display fields leave the search index', () => {
  const mission = indexMission(row('sample', {
    specifications: { manufacturer: 'Example Lab', missionFamily: 'Pathfinder', launchMass: '420 kg' },
    identity: { alias: 'Finder', summary: 'Brief' }, timeline: [{ notes: 'internal note' }], description: 'Long copy',
  }))
  const result = explore([mission], { ...DEFAULT_QUERY, q: 'finder' }, [])
  assert.equal(result.missions[0].description, 'Brief')
  assert.equal(result.missions[0].specs.launchMass, '420 kg')
  assert.doesNotMatch(JSON.stringify(result), /internal note|Long copy|Finder|Example Lab|Pathfinder|instrumentNotes/)
})
