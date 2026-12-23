'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MissionCard } from '@/types/mission'
import { legacyStatusFor, statusMeta, typeLabel } from '../services/missionClassification'
import type { MissionOverview } from '../services/missionControl'
import {
  comparisonSlugs, DEFAULT_QUERY, MAX_COMPARE, queryParams, readQuery,
  type ExplorerCard, type ExplorerQuery, type Results,
} from '../services/explorerQuery'
import { ControlHeader, MissionGridCard, MissionImage, MissionSpotlight, UpcomingMilestones } from './MissionControl'
import { CompareButton, MissionComparison } from './MissionComparison'
import { ExplorerToolbar } from './ExplorerToolbar'
import css from './MissionControl.module.css'
import styles from './Explorer.module.css'

interface Props {
  guides?: React.ReactNode
  overview: MissionOverview | null
  featured: MissionCard[]
  query: ExplorerQuery
  initial: Results | null
}

function updateUrl(query: ExplorerQuery, slugs: string[], replace: boolean) {
  const url = new URL(window.location.href)
  url.search = queryParams(query, slugs).toString()
  if (url.href === window.location.href) return
  if (replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)
}

export function MissionsPage({ query: seed, initial, featured, overview, guides }: Props) {
  const [query, setQuery] = useState(seed)
  const [results, setResults] = useState(initial)
  const [selected, setSelected] = useState(initial?.selected || [])
  const [comparing, setComparing] = useState(selected.length >= 2)
  const [pending, setPending] = useState(0)
  const [failed, setFailed] = useState(initial ? 0 : 1)
  const request = useRef<AbortController | null>(null)
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastSearch = useRef('')
  const sentinel = useRef<HTMLDivElement | null>(null)

  const load = useCallback((filters: ExplorerQuery, page: number, typing = false, compare: string[] = []) => {
    if (page > 1 && request.current) return
    request.current?.abort()
    clearTimeout(debounce.current)
    const controller = new AbortController()
    request.current = controller
    setPending(page)
    setFailed(0)
    const run = async () => {
      try {
        const params = queryParams(filters, compare)
        params.set('page', String(page))
        const response = await fetch('/api/missions?' + params, { signal: controller.signal })
        if (!response.ok) throw new Error('Unable to load missions')
        const next: Results = await response.json()
        if (controller.signal.aborted) return
        setResults(previous => {
          if (!previous || page === 1) return next
          const seen = new Set(previous.missions.map(m => m.id))
          const more = next.missions.filter(m => !seen.has(m.id))
          return { ...next, missions: [...previous.missions, ...more] }
        })
        if (compare.length) {
          setSelected(next.selected)
          setComparing(next.selected.length >= 2)
        }
      } catch {
        if (!controller.signal.aborted) setFailed(page)
      } finally {
        if (request.current === controller) {
          request.current = null
          setPending(0)
        }
      }
    }
    if (typing) debounce.current = setTimeout(run, 220)
    else void run()
  }, [])

  useEffect(() => {
    lastSearch.current = location.search
    const restore = () => {
      // Anchor navigation must preserve loaded pages, filters and scroll position.
      if (lastSearch.current === location.search) return
      lastSearch.current = location.search
      const params = new URLSearchParams(location.search)
      const restored = readQuery(params)
      setQuery(restored)
      setComparing(false)
      load(restored, 1, false, comparisonSlugs(params))
    }
    window.addEventListener('popstate', restore)
    return () => {
      window.removeEventListener('popstate', restore)
      clearTimeout(debounce.current)
      request.current?.abort()
    }
  }, [load])

  const more = !!results && results.missions.length < results.total
  useEffect(() => {
    const node = sentinel.current
    if (!node || pending || failed || !more || !results || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) load(query, results.page + 1)
    }, { rootMargin: '450px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [failed, load, more, pending, query, results])

  const change = (patch: Partial<ExplorerQuery>, typing = false) => {
    const next = { ...query, ...patch }
    if (next.view === 'timeline' && next.sort !== 'oldest') next.sort = 'newest'
    if (patch.q && !query.q && next.view !== 'timeline') next.sort = 'relevance'
    setQuery(next)
    updateUrl(next, [], typing && !!query.q)
    lastSearch.current = location.search
    if (patch.view && Object.keys(patch).length === 1 && next.sort === query.sort && !failed) return
    load(next, 1, typing)
  }

  const toggle = (card: ExplorerCard) => {
    setSelected(previous => previous.some(m => m.id === card.id)
      ? previous.filter(m => m.id !== card.id)
      : previous.length < MAX_COMPARE ? [...previous, card] : previous)
  }

  const setOpen = (value: boolean) => {
    setComparing(value)
    updateUrl(query, value ? selected.map(m => m.slug) : [], true)
    lastSearch.current = location.search
  }

  const missions = results?.missions ?? []
  const grid = query.view === 'grid'
  const timeline = query.view === 'timeline'
  return (
    <div className={`container ${css.page}`}>
      <ControlHeader overview={overview} showGuides={!!guides} />
      <MissionSpotlight slides={featured} />
      {!!overview?.milestones.length && <UpcomingMilestones overview={overview} />}
      <section id="explorer" className={styles.explorer} aria-labelledby="directory-heading" aria-busy={!!pending}>
        <ExplorerToolbar query={query} facets={results?.facets} total={failed === 1 ? null : results?.total ?? null}
          change={change} busy={pending === 1} />
        {pending === 1 ? (
          <div className={styles.loading} aria-hidden />
        ) : failed === 1 ? null : !missions.length ? (
          <div className={styles.empty}>
            <h3>No missions found</h3>
            <p>Try a different name or remove a filter.</p>
            <button className="btn btn-outline" onClick={() => change(DEFAULT_QUERY)}>Reset explorer</button>
          </div>
        ) : (
          <>
            <div className={grid ? `grid-3 ${css.grid}` : timeline ? styles.timeline : styles.rows}>
              {missions.map((mission, i) => (
                <div className={styles.item} key={mission.id}>
                  {timeline && missions[i - 1]?.year !== mission.year && <h3>{mission.year || 'Date unknown'}</h3>}
                  <div className={grid ? styles.tile : styles.row}>
                    {grid ? <MissionGridCard mission={mission} /> : (
                      <a data-mission-action="profile" href={`/mission/${mission.slug}`}>
                        <div className={styles.thumb}><MissionImage sizes="(max-width: 820px) 72px, 110px" mission={mission} /></div>
                        <div className={styles.name}>
                          <strong>{mission.name}</strong>
                          <span>{[mission.agency?.shortName, typeLabel(mission.missionType), mission.destination].filter(Boolean).join(' · ')}</span>
                        </div>
                        <div className={styles.date}>
                          <StatusBadge status={mission.status} />
                          <span>{mission.launchLabel || 'Date unknown'}</span>
                        </div>
                      </a>
                    )}
                    <CompareButton card={mission} selected={selected} toggle={toggle} />
                  </div>
                </div>
              ))}
            </div>
            {more && !failed && <div ref={sentinel} className={styles.more}>
              <button className="btn btn-outline" disabled={!!pending} onClick={() => load(query, results.page + 1)}>
                {pending ? 'Loading…' : 'Load more missions'}
              </button>
            </div>}
          </>
        )}
        {!!failed && (
          <div className={styles.empty} role="alert">
            <p>{failed > 1 ? 'Could not load more missions.' : 'Mission data is temporarily unavailable.'}</p>
            <button className="btn btn-outline" onClick={() => initial ? load(query, failed) : location.reload()}>Try again</button>
          </div>
        )}
        <MissionComparison selected={selected} open={comparing} setOpen={setOpen} toggle={toggle} clear={() => setSelected([])} />
      </section>
      {guides && <div id="guides" className={styles.guides}>{guides}</div>}
      {!overview?.milestones.length && <UpcomingMilestones overview={overview} />}
    </div>
  )
}

// ── Status badge (shared) ─────────────────────────────────────
// Renders any status value — legacy base-column values (on cards) or the
// extended 15-stage lifecycle values (on the detail page) — via the shared
// taxonomy, so labels + colors stay consistent everywhere.
export function StatusBadge({ status }: { status: string }) {
  const { label, color } = statusMeta(status)
  const isPulse = legacyStatusFor(status) === 'active'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontFamily: 'var(--font-sans)', fontSize: '0.78rem', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase', color }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, display: 'inline-block', boxShadow: isPulse ? `0 0 8px ${color}` : 'none' }} />
      {label}
    </span>
  )
}
