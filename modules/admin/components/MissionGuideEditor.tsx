'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Plus, Trash2 } from 'lucide-react'
import type { GuideCopy, Topic } from '@/modules/missions/services/guideContent'
import { guidePath } from '@/modules/missions/services/missionGuides'
import type { GuideAction, GuideChoice, GuideOptions, GuideRecord } from '../services/guideWorkflow'
import { submitGuide } from '../services/submitGuide'
import css from './MissionGuideAdmin.module.css'

const messages: Record<GuideAction, string> = {
  save: 'Draft saved.', review: 'Ready for review.', publish: 'Guide published.',
  unpublish: 'Removed from public pages. Your draft is saved.', return: 'Returned to draft.',
}

function blankGuide(): GuideCopy {
  return {
    kind: 'agency', key: '', title: '', intro: '', focus: '', explanation: '',
    questions: [{ question: '', answer: '' }, { question: '', answer: '' }], further: ['', ''],
  }
}

function Choice({ label, options, value, change }: {
  label: string; options: GuideChoice[]; value: string; change: (value: string) => void
}) {
  return <label>{label}<select value={value} onChange={e => change(e.target.value)}>
    <option value="">Select…</option>
    {options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
  </select></label>
}

function Subject({ draft, options, change }: { draft: GuideCopy; options: GuideOptions; change: (topic: Topic) => void }) {
  return <>
    <label>Guide type<select value={draft.kind} onChange={e => {
      const kind = e.target.value as Topic['kind']
      if (kind === 'compare') change({ kind, pair: ['', ''] })
      else if (kind === 'upcoming') change({ kind })
      else change({ kind, key: '' })
    }}>
      <option value="agency">Agency</option><option value="destination">Destination</option>
      <option value="compare">Comparison</option><option value="upcoming">Upcoming missions</option>
    </select></label>
    {draft.kind === 'compare' ? <div className={css.pair}>
      <Choice label="First mission" options={options.compare} value={draft.pair[0]}
        change={value => change({ kind: 'compare', pair: [value, draft.pair[1]] })} />
      <Choice label="Second mission" options={options.compare} value={draft.pair[1]}
        change={value => change({ kind: 'compare', pair: [draft.pair[0], value] })} />
    </div> : draft.kind !== 'upcoming' && <Choice label={draft.kind === 'agency' ? 'Agency' : 'Destination'}
      options={options[draft.kind]} value={draft.key} change={key => change({ kind: draft.kind, key })} />}
    <p>The subject sets the permanent URL. Choose a new guide for another subject.</p>
  </>
}

function ReviewCopy({ guide }: { guide: GuideCopy }) {
  return <div className={css.fields}>
    <section>
      <small>{guide.featured ? 'Featured guide' : 'Guide'}</small>
      <h2>{guide.title}</h2>
      <p>{guide.intro}</p>
      <h3>{guide.focus}</h3>
      <p>{guide.explanation}</p>
      <a href={guide.further[1]} target="_blank" rel="noopener noreferrer">
        {guide.further[0]} <ArrowUpRight size={15} />
      </a>
      <p className={css.path}>{guide.further[1]}</p>
    </section>
    <section>
      <h2>Frequently asked questions</h2>
      {guide.questions.map(item => <div className={css.question} key={item.question}>
        <strong>{item.question}</strong><p>{item.answer}</p>
      </div>)}
    </section>
    <section>
      <h2>Search appearance</h2>
      <strong>{guide.seoTitle || guide.title}</strong>
      <p>{guide.seoDescription || guide.intro}</p>
    </section>
  </div>
}

type Props = {
  initial: GuideRecord | null
  options: GuideOptions
  onChange: (row: GuideRecord) => void
  onClose: () => void
}

export function MissionGuideEditor({ initial, options, onChange, onClose }: Props) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial?.draft ?? blankGuide())
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const path = saved?.path || guidePath(draft)
  const stage = saved?.stage ?? 'draft'
  const review = stage === 'review'
  const ready = draft.kind === 'compare' ? draft.pair.every(Boolean) && draft.pair[0] !== draft.pair[1]
    : draft.kind === 'upcoming' || !!draft.key

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function edit(patch: Partial<GuideCopy>) {
    setDraft({ ...draft, ...patch } as GuideCopy)
    setDirty(true)
    setError('')
    setNotice('')
  }

  async function submit(action: GuideAction) {
    if (action === 'unpublish' && !window.confirm('Remove the live guide and its sitemap entry? The draft will remain.')) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const [row] = await submitGuide({
        action, path, revision: saved?.revision ?? 0, draft: action === 'save' ? draft : undefined,
      })
      setSaved(row)
      setDraft(row.draft)
      setDirty(false)
      onChange(row)
      setNotice(messages[action])
      if (action === 'review' || action === 'return') window.scrollTo(0, 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save.')
    } finally {
      setBusy(false)
    }
  }

  return <section className={css.page}>
    <button disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard unsaved changes?')) onClose() }}>
      <ArrowLeft size={15} /> All guides
    </button>
    <div className={css.header}>
      <h1>{review ? 'Review guide' : saved ? 'Edit guide' : 'New guide'}</h1>
      {saved?.published_at && <a href={saved.path} target="_blank" rel="noopener noreferrer">View live page <ArrowUpRight size={15} /></a>}
    </div>
    <div className={css.editor}>
      {review ? <ReviewCopy guide={draft} /> : <fieldset className={css.fields} disabled={busy}>
        <section>
          <h2>Guide content</h2>
          {!saved && <Subject draft={draft} options={options} change={edit} />}
          <label>Page title<input maxLength={150} value={draft.title} onChange={e => edit({ title: e.target.value })} /></label>
          <label>Introduction<textarea aria-label="Introduction" rows={3} maxLength={800} value={draft.intro} onChange={e => edit({ intro: e.target.value })} />
            <span>{draft.intro.trim().length} characters · Minimum 60 for review</span></label>
          <label>Section heading<input maxLength={180} value={draft.focus} onChange={e => edit({ focus: e.target.value })} /></label>
          <label>Explanation<textarea aria-label="Explanation" rows={7} maxLength={4000} value={draft.explanation} onChange={e => edit({ explanation: e.target.value })} />
            <span>{draft.explanation.trim().length} characters · Minimum 160 for review</span></label>
          <label>Further reading label<input maxLength={150} value={draft.further[0]} onChange={e => edit({ further: [e.target.value, draft.further[1]] })} /></label>
          <label>Reading link<input placeholder="https:// or /path" maxLength={1024} value={draft.further[1]} onChange={e => edit({ further: [draft.further[0], e.target.value] })} /></label>
        </section>
        <section>
          <h2>Frequently asked questions</h2>
          <p>Include at least two. The same answers appear on the page and in search metadata.</p>
          {draft.questions.map((entry, i) => <div className={css.question} key={i}>
            <label>Question {i + 1}<input maxLength={200} value={entry.question}
              onChange={e => edit({ questions: draft.questions.map((q, j) => i === j ? { ...q, question: e.target.value } : q) })} /></label>
            <label>Answer {i + 1}<textarea aria-label={'Answer ' + (i + 1)} rows={3} maxLength={1500} value={entry.answer}
              onChange={e => edit({ questions: draft.questions.map((q, j) => i === j ? { ...q, answer: e.target.value } : q) })} /></label>
            <button aria-label={'Remove question ' + (i + 1)} onClick={() => edit({ questions: draft.questions.filter((_, j) => j !== i) })}>
              <Trash2 size={14} /> Remove
            </button>
          </div>)}
          {draft.questions.length < 12 && <button onClick={() => edit({ questions: [...draft.questions, { question: '', answer: '' }] })}>
            <Plus size={16} /> Add question
          </button>}
        </section>
        <section>
          <h2>Search appearance</h2>
          <p>Leave these blank to use the page title and introduction.</p>
          <label>Search title<input maxLength={100} value={draft.seoTitle || ''} onChange={e => edit({ seoTitle: e.target.value })} /></label>
          <label>Search description<textarea aria-label="Search description" rows={3} maxLength={240} value={draft.seoDescription || ''} onChange={e => edit({ seoDescription: e.target.value })} /></label>
          <label className={css.check}><input type="checkbox" checked={!!draft.featured} onChange={e => edit({ featured: e.target.checked })} />
            Feature in related lists and on the homepage (up to three guides)</label>
        </section>
      </fieldset>}
      <aside className={css.publish}>
        <div className={css.header}><h2>Publishing</h2><span className={css.badge} data-stage={stage}>{dirty ? 'Unsaved' : review ? 'In review' : stage}</span></div>
        <p className={css.path}>{ready ? path : 'Choose a subject to see the URL.'}</p>
        {saved?.published_at && <p>The current version stays public until you publish changes or unpublish.</p>}
        {review && <p>Check the facts, links and questions before publishing. Return to draft to edit.</p>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {!review && (!saved || dirty) && <button className={css.primary} disabled={busy || !dirty || !ready || !draft.title.trim()} onClick={() => submit('save')}>Save draft</button>}
        {saved && !dirty && stage === 'draft' && <button className={css.primary} disabled={busy} onClick={() => submit('review')}>Send for review</button>}
        {review && <>
          <button className={css.primary} disabled={busy} onClick={() => submit('publish')}>Publish guide</button>
          <button disabled={busy} onClick={() => submit('return')}>Return to draft</button>
        </>}
        {!!saved?.published_at && <button disabled={busy || dirty} onClick={() => submit('unpublish')}>Unpublish</button>}
        {busy && <p role="status">Saving…</p>}
      </aside>
    </div>
  </section>
}
