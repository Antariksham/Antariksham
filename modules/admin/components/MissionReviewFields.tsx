'use client'

import type { MissionReview } from '@/types/mission'
import { invalidateReview, MAX_SOURCES, REVIEW_LABELS, SCHEDULES, reviewState, validateReview } from '@/modules/missions/services/missionReview'

const field = {
  display: 'block', width: '100%', minWidth: 0, marginTop: 5, padding: '9px 11px',
  background: 'var(--black)', color: 'var(--white)', border: '1px solid var(--border)', borderRadius: 7,
}
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 185px),1fr))', gap: 12 }
const button = { color: 'var(--accent)', cursor: 'pointer', fontWeight: 600, padding: '6px 0', background: 'none', border: 0 }

export function MissionReviewFields({ value, onChange, date, countdown }: {
  value: MissionReview
  onChange: (review: MissionReview) => void
  date: string
  countdown: boolean
}) {
  const today = new Date().toISOString().slice(0, 10)
  const issues = validateReview(value, date, today)
  const state = issues.length ? 'pending' : reviewState(value, today)
  const update = (changes: Partial<MissionReview>) => onChange({ ...invalidateReview(value), ...changes })
  const source = (i: number, changes: Partial<MissionReview['sources'][number]>) =>
    update({ sources: value.sources.map((s, index) => index === i ? { ...s, ...changes } : s) })

  return (
    <div style={{ display: 'grid', gap: 14, fontSize: 14, lineHeight: 1.5 }}>
      <div style={grid}>
        <label>Launch schedule
          <select style={field} value={value.schedule} onChange={e => update({ schedule: e.target.value as MissionReview['schedule'], target: '' })}>
            {Object.entries(SCHEDULES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        {['month', 'year'].includes(value.schedule) && (
          <label>Target {value.schedule}
            <input style={field} type={value.schedule === 'year' ? 'text' : 'month'} placeholder={value.schedule === 'year' ? 'YYYY' : 'YYYY-MM'}
              value={value.target} onChange={e => update({ target: e.target.value })} />
          </label>
        )}
      </div>
      {value.sources.map((s, i) => (
        <fieldset key={i} style={{ minWidth: 0, padding: 14, border: '1px solid var(--border)', borderRadius: 8 }}>
          <legend>Source {i + 1}</legend>
          <div style={grid}>
            <label>Document or page title<input style={field} maxLength={160} value={s.title} onChange={e => source(i, { title: e.target.value })} /></label>
            <label>Source URL<input style={field} type="url" placeholder="https://…" value={s.url} onChange={e => source(i, { url: e.target.value })} /></label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
            <label><input type="checkbox" checked={s.primary} onChange={e => source(i, { primary: e.target.checked })} /> Primary source</label>
            <button type="button" style={button} onClick={() => update({ sources: value.sources.filter((_, n) => n !== i) })}>Remove source {i + 1}</button>
          </div>
        </fieldset>
      ))}
      {value.sources.length < MAX_SOURCES && <button type="button" style={{ ...button, justifySelf: 'start' }}
        onClick={() => update({ sources: [...value.sources, { title: '', url: '', primary: false }] })}>+ Add source</button>}
      <div>
        <strong>{REVIEW_LABELS[state]}</strong> · Check the mission facts and schedule against a primary source before entering both dates. Editing mission content clears the review.
      </div>
      <div style={grid}>
        <label>Reviewed on (UTC)<input style={field} type="date" max={today} value={value.reviewedOn} onChange={e => onChange({ ...value, reviewedOn: e.target.value })} /></label>
        <label>Next review (UTC)<input style={field} type="date" value={value.nextReviewOn} onChange={e => onChange({ ...value, nextReviewOn: e.target.value })} /></label>
      </div>
      <div aria-live="polite">
        {issues.map(issue => <div key={issue.message} style={{ color: 'var(--red)' }}>{issue.message}</div>)}
        {countdown && (value.schedule !== 'confirmed' || state !== 'reviewed') &&
          <div>Countdown hidden until the schedule is confirmed and the review is current.</div>}
      </div>
    </div>
  )
}
