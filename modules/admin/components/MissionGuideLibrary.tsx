'use client'

import { useState } from 'react'
import { ArrowRight, CalendarDays, Columns2, Download, Landmark, Orbit, Plus, Search, Star } from 'lucide-react'
import type { GuideOptions, GuideRecord } from '../services/guideWorkflow'
import { MissionGuideEditor } from './MissionGuideEditor'
import { submitGuide } from '../services/submitGuide'
import css from './MissionGuideAdmin.module.css'

const icons = { agency: Landmark, destination: Orbit, compare: Columns2, upcoming: CalendarDays }
const labels = { all: 'All', draft: 'Drafts', review: 'In review', published: 'Published' }

type Props = { initial: GuideRecord[]; options: GuideOptions; missing: number }

export function MissionGuideLibrary({ initial, options, missing }: Props) {
  const [rows, setRows] = useState(initial)
  const [editing, setEditing] = useState<GuideRecord | 'new' | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<keyof typeof labels>('all')
  const [pending, setPending] = useState(missing)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const filtered = rows.filter(row => (filter === 'all' || row.stage === filter)
    && (row.draft.title + ' ' + row.path).toLowerCase().includes(query.trim().toLowerCase()))

  async function importGuides() {
    if (!window.confirm('Import and publish the original guides? Existing drafts and published guides will be kept.')) return
    setBusy(true)
    try {
      const imported = await submitGuide({ action: 'import' })
      setRows([...imported, ...rows])
      setPending(0)
      setMessage('Imported ' + imported.length + ' guides. Existing guides were kept.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import failed.')
    } finally {
      setBusy(false)
    }
  }

  function open(record: typeof editing) {
    setEditing(record)
    setMessage('')
    window.scrollTo(0, 0)
  }

  if (editing) return <MissionGuideEditor initial={editing === 'new' ? null : editing} options={options}
    onClose={() => open(null)} onChange={row => {
      setRows([row, ...rows.filter(r => r.path !== row.path)])
      setFilter('all')
      setQuery('')
    }} />

  return <section className={css.page}>
    <header className={css.header}>
      <div><small>Editorial library</small><h1>Mission guides</h1></div>
      <button disabled={busy} className={css.primary} onClick={() => open('new')}><Plus size={17} />New guide</button>
    </header>
    {pending > 0 && <div className={css.importer}>
      <div><strong>Bring the original guides into the library</strong>
        <p>Import and publish up to {pending} missing guides. Existing records stay unchanged.</p></div>
      <button disabled={busy} onClick={importGuides}><Download size={16} />{busy ? 'Importing…' : 'Import and publish'}</button>
    </div>}
    {message && <p role="status">{message}</p>}
    <div className={css.toolbar}>
      <div className={css.filters}>
        {(Object.keys(labels) as (keyof typeof labels)[]).map(stage =>
          <button key={stage} aria-pressed={filter === stage} onClick={() => setFilter(stage)}>
            {labels[stage]} <span>{stage === 'all' ? rows.length : rows.filter(row => row.stage === stage).length}</span>
          </button>)}
      </div>
      <label className={css.search}><Search size={17} /><input type="search" placeholder="Search guides" aria-label="Search guides"
        value={query} onChange={e => setQuery(e.target.value)} /></label>
    </div>
    <div className={css.list}>
      {!filtered.length && <p>{rows.length ? 'No guides match these filters.' : 'Create a guide or import the originals to get started.'}</p>}
      {filtered.map(row => {
        const Icon = icons[row.draft.kind]
        return <button key={row.path} className={css.row} onClick={() => open(row)} disabled={busy}>
          <span className={css.icon}><Icon size={20} /></span>
          <span><strong>{row.draft.title} {row.draft.featured && <Star size={14} aria-label="Featured" />}</strong>
            <span className={css.path}>{row.path}</span></span>
          <span className={css.badge} data-stage={row.stage}>{row.stage === 'review' ? 'In review' : row.stage}
            {row.published_at && row.stage !== 'published' && ' · Live copy'}</span>
          <ArrowRight size={18} />
        </button>
      })}
    </div>
  </section>
}
