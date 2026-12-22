import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyReview, invalidateReview, launchDay, parseReview, preciseLaunch, readReview,
  reviewState, scheduleLabel, validateReview,
} from './missionReview.ts'

const date = '2030-10-17'
const today = '2029-10-20'
const source = { title: 'Mission brief', url: 'https://example.org/brief', primary: true }
const reviewed = {
  ...emptyReview(), schedule: 'confirmed' as const, sources: [source],
  reviewedOn: '2029-10-01', nextReviewOn: '2029-11-01',
}

test('legacy data has no implied editorial check or confirmed future date', () => {
  for (const raw of [null, {}, undefined, 'invalid']) {
    const review = readReview(raw, date)
    assert.equal(reviewState(review), 'pending')
    assert.equal(preciseLaunch(review, 'upcoming', 'pending'), false)
    assert.match(scheduleLabel(review, date, 'upcoming', 'pending'), /Unconfirmed/)
    assert.equal(scheduleLabel(review, date, 'completed', 'pending'), 'October 17, 2030')
  }
})

test('only current confirmed schedules permit upcoming countdowns and precise metadata', () => {
  assert.deepEqual(readReview(reviewed, date, today), reviewed)
  assert.equal(reviewState(reviewed, today), 'reviewed')
  assert.equal(preciseLaunch(reviewed, 'upcoming', 'reviewed'), true)
  assert.equal(reviewState(reviewed, reviewed.nextReviewOn), 'due')
  assert.equal(preciseLaunch(reviewed, 'upcoming', 'due'), false)
  assert.match(scheduleLabel(reviewed, date, 'upcoming', 'due'), /Unconfirmed/)
  const estimated = { ...reviewed, schedule: 'estimated' as const }
  assert.equal(preciseLaunch(estimated, 'upcoming', 'reviewed'), false)
  assert.match(scheduleLabel(estimated, date, 'upcoming', 'reviewed'), /Estimated/)
})

test('editing facts or sources clears approval and keeps source references', () => {
  const draft = invalidateReview(reviewed)
  assert.equal(draft.reviewedOn, '')
  assert.equal(draft.nextReviewOn, '')
  assert.equal(draft.schedule, 'unspecified')
  assert.deepEqual(draft.sources, reviewed.sources)
  assert.deepEqual(validateReview(draft, date, today), [])
})

test('invalid evidence is blocked on save and ignored on public reads', () => {
  for (const url of ['javascript:alert(1)', 'data:text/plain,hello', 'http://example.org', 'https://user:pass@example.org', '']) {
    const raw = { ...reviewed, sources: [{ ...source, url }] }
    assert.ok(validateReview(raw, date, today).length)
    assert.deepEqual(readReview(raw, date, today), emptyReview())
  }
  assert.ok(validateReview({ ...reviewed, sources: [source, { ...source, url: source.url + '#section' }] }, date, today).length)
  assert.equal(parseReview({ ...reviewed, sources: [{ ...source, primary: 'false' }] }), null)
  assert.equal(parseReview({ ...reviewed, sources: Array(21).fill(source) }), null)
  assert.equal(parseReview({ ...reviewed, schedule: '__proto__' }), null)
})

test('reviews require a primary reference, a real past or present day and a later due date', () => {
  for (const changes of [
    { sources: [] }, { sources: [{ ...source, primary: false }] },
    { reviewedOn: '2029-02-29' }, { reviewedOn: '2029-10-21' }, { reviewedOn: '' },
    { nextReviewOn: reviewed.reviewedOn }, { nextReviewOn: '' },
  ]) assert.ok(validateReview({ ...reviewed, ...changes }, date, today).length)
  assert.ok(validateReview(reviewed, '', today).length)
})

test('partial schedules need no placeholder day, stay stable across zones and reject contradictions', () => {
  for (const [schedule, target, label] of [
    ['year', '2030', 'Target 2030'], ['month', '2030-02', 'Target February 2030'], ['tbd', '', 'TBD'],
  ] as const) {
    const r = { ...reviewed, schedule, target }
    assert.deepEqual(validateReview(r, '', today), [])
    assert.ok(validateReview(r, date, today).length)
    assert.equal(scheduleLabel(r, '', 'upcoming', 'reviewed'), label)
    assert.equal(preciseLaunch(r, 'upcoming', 'reviewed'), false)
  }
  assert.ok(validateReview({ ...reviewed, schedule: 'month', target: '2030-13' }, '', today).length)
})

test('database timestamps preserve the launch day in the editor, cards and review checks', () => {
  for (const input of [date, date + 'T00:00:00+00:00', date + 'T00:00:00.000Z']) {
    const day = launchDay(input)
    assert.equal(day, date)
    assert.deepEqual(readReview(reviewed, day, today), reviewed)
    assert.equal(scheduleLabel(emptyReview(), day, 'active', 'pending'), 'October 17, 2030')
  }
  for (const input of [null, '2029-02-29T00:00:00Z', '2029-01-01Trailer']) assert.equal(launchDay(input), '')
})
