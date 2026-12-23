'use client'

import { recordAction } from '../analytics/MissionBeacon'
import { useEffect, useState } from 'react'
import { Check, Copy, LayoutGrid, List, ListOrdered, Orbit, Search, SlidersHorizontal, X } from 'lucide-react'
import { statusMeta } from '../services/missionClassification'
import { DEFAULT_QUERY, FILTERS, STATUSES, VIEWS, type ExplorerQuery, type Facets, type Filter } from '../services/explorerQuery'
import css from './Explorer.module.css'

const labels = { agency: 'Lead agency', destination: 'Destination', type: 'Mission type', year: 'Launch year', review: 'Editorial review', outcome: 'Launch outcome' }
const icons = { grid: LayoutGrid, list: List, timeline: ListOrdered }
const advanced = FILTERS.filter(key => key !== 'destination')

export function ShareLink({ comparison }: { comparison?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  useEffect(() => {
    if (state !== 'copied') return
    const timer = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [state])
  function shareUrl() {
    if (comparison) return new URL(comparison, window.location.origin).href
    const url = new URL(window.location.href)
    url.hash = 'explorer'
    return url.href
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl())
      recordAction('copy')
      setState('copied')
    } catch { setState('manual') }
  }
  return state === 'manual' ? (
    <input aria-label="Link to copy" className={css.shareInput} readOnly value={shareUrl()}
      autoFocus onFocus={e => e.target.select()} onBlur={() => setState('idle')} />
  ) : (
    <button className={css.link} onClick={copy} aria-live="polite">
      {state === 'copied' ? <><Check size={15} />Copied</> : <><Copy size={15} />{comparison ? 'Copy comparison' : 'Copy link'}</>}
    </button>
  )
}

export function ExplorerToolbar({ query, facets, total, change, busy }: {
  query: ExplorerQuery
  facets?: Facets
  total: number | null
  change: (patch: Partial<ExplorerQuery>, typing?: boolean) => void
  busy: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const active = advanced.filter(key => query[key])
  const destinations = facets?.destination ?? []
  const filtered = FILTERS.some(k => query[k]) || query.status !== 'all' || query.q
  const reset = () => change({ ...DEFAULT_QUERY, view: query.view, sort: query.sort })
  function select(key: Filter) {
    const options = facets?.[key] || []
    return (
      <label key={key}>{labels[key]}
        <select aria-label={labels[key]} value={query[key]} onChange={e => change({ [key]: e.target.value })}>
          <option value="">All</option>
          {query[key] && !options.some(o => o.value === query[key]) && <option value={query[key]}>{query[key]} (0)</option>}
          {options.map(o => <option key={o.value} value={o.value}>{o.label} ({o.count})</option>)}
        </select>
      </label>
    )
  }
  return (
    <div className={css.tools}>
      <div className={css.heading}>
        <h2 id="directory-heading">Mission explorer</h2>
        <ShareLink />
      </div>
      <div className={css.controls}>
        <label className={css.search}>
          <Search size={19} aria-hidden />
          <input aria-label="Search missions" type="search" maxLength={120} value={query.q}
            onChange={e => change({ q: e.target.value }, true)} placeholder="Search missions, spacecraft or agencies" />
        </label>
        <button className={css.filterButton} aria-expanded={expanded} aria-controls="more-filters" onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={16} /> Filters {active.length || ''}
        </button>
        <select aria-label="Sort missions" value={query.sort} onChange={e => change({ sort: e.target.value as ExplorerQuery['sort'] })}>
          {query.view !== 'timeline' && <option value="relevance">{query.q ? 'Best match' : 'Default order'}</option>}
          <option value="newest">Newest launch</option>
          <option value="oldest">Oldest launch</option>
          {query.view !== 'timeline' && <option value="name">Name A–Z</option>}
        </select>
        <div className={css.switch} role="group" aria-label="View">
          {VIEWS.map(view => {
            const Icon = icons[view]
            return <button key={view} title={view + ' view'} aria-label={view + ' view'} aria-pressed={query.view === view}
              onClick={() => change({ view })}><Icon size={18} /></button>
          })}
        </div>
      </div>
      <div id="more-filters" hidden={!expanded}>
        <div className={css.advanced}>{advanced.map(select)}{select('destination')}</div>
      </div>
      <div className={css.status} role="group" aria-label="Mission status">
        {STATUSES.map(status => (
          <button key={status} aria-pressed={query.status === status} onClick={() => change({ status: query.status === status ? 'all' : status })}>
            {status === 'all' ? 'All' : statusMeta(status).label}
          </button>
        ))}
      </div>
      {!!destinations.length && (
        <div className={css.destinations} role="group" aria-label="Explore by destination">
          {destinations.map(d => (
            <button key={d.value} aria-pressed={query.destination === d.value}
              onClick={() => change({ destination: query.destination === d.value ? '' : d.value })}>
              {d.color ? <i aria-hidden style={{ backgroundColor: d.color }} /> : <Orbit size={19} aria-hidden />}
              {d.label}<small>{d.count}</small>
            </button>
          ))}
        </div>
      )}
      <div className={css.summary}>
        <span role="status">{busy ? 'Searching…' : total === null ? 'Results unavailable' : total + (total === 1 ? ' mission' : ' missions')}</span>
        {FILTERS.filter(k => query[k]).map(key => (
          <button key={key} onClick={() => change({ [key]: '' })}>
            {labels[key]} · {facets?.[key].find(o => o.value === query[key])?.label || query[key]} <X size={13} />
          </button>
        ))}
        {filtered && <button className={css.link} onClick={reset}>Clear filters</button>}
      </div>
    </div>
  )
}
