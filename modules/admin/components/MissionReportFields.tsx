'use client'

import type { MissionReport } from '@/types/mission'
import { MAX_REPORTS, REPORT_KINDS, validateReports } from '@/modules/missions/services/missionReports'

const field = {
  display: 'block', width: '100%', minWidth: 0, marginTop: 5, padding: '9px 11px',
  background: 'var(--black)', color: 'var(--white)', border: '1px solid var(--border)', borderRadius: 7,
}
const button = { color: 'var(--accent)', cursor: 'pointer', fontWeight: 600, padding: '6px 0', background: 'none', border: 0 }

export function MissionReportFields({ value, onChange }: {
  value: MissionReport[]
  onChange: (next: MissionReport[]) => void
}) {
  const patch = (index: number, changes: Partial<MissionReport>) =>
    onChange(value.map((item, i) => i === index ? { ...item, ...changes } : item))
  const today = new Date().toISOString().slice(0, 10)
  return (
    <div style={{ display: 'grid', gap: 12, fontSize: 14 }}>
      {value.map((r, i) => (
        <fieldset key={i} style={{ display: 'grid', gap: 12, padding: 14, minWidth: 0, border: '1px solid var(--border)', borderRadius: 8 }}>
          <legend>Report {i + 1}</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 180px),1fr))', gap: 12 }}>
            <label>Type<select style={field} value={r.kind} onChange={e => patch(i, { kind: e.target.value as MissionReport['kind'] })}>
              {Object.entries(REPORT_KINDS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select></label>
            <label>Published on<input style={field} type="date" max={today} value={r.date} onChange={e => patch(i, { date: e.target.value })} /></label>
          </div>
          <label>Title<input style={field} maxLength={180} value={r.title} onChange={e => patch(i, { title: e.target.value })} /></label>
          <label>Summary<textarea style={field} maxLength={1200} value={r.summary} onChange={e => patch(i, { summary: e.target.value })} /></label>
          <label>{r.kind === 'update' ? 'Official agency URL' : 'Source URL'}<input style={field} type="url" placeholder="https://…" value={r.url} onChange={e => patch(i, { url: e.target.value })} /></label>
          <button type="button" style={{ ...button, justifySelf: 'end' }} onClick={() => onChange(value.filter((_, n) => n !== i))}>Remove report {i + 1}</button>
        </fieldset>
      ))}
      {value.length < MAX_REPORTS && <button type="button" style={{ ...button, justifySelf: 'start' }}
        onClick={() => onChange([...value, { kind: 'finding', date: '', title: '', summary: '', url: '' }])}>+ Add report</button>}
      <div aria-live="polite">{validateReports(value, today).map(issue => <div key={issue.message} style={{ color: 'var(--red)' }}>{issue.message}</div>)}</div>
    </div>
  )
}
