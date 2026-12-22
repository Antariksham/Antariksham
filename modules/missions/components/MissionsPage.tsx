'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import type { MissionCard, MissionStatus } from '@/types/mission'
import { statusMeta, legacyStatusFor } from '@/modules/missions/services/missionClassification'
import type { MissionOverview } from '../services/missionControl'
import { ControlHeader, MissionGridCard, MissionSpotlight, UpcomingMilestones } from './MissionControl'
import css from './MissionControl.module.css'

const STATUSES: { value: MissionStatus | 'all'; label: string }[] = [
  { value: 'all',            label: 'All'           },
  { value: 'active',         label: 'Active'        },
  { value: 'upcoming',       label: 'Upcoming'      },
  { value: 'in-development', label: 'In Development'},
  { value: 'completed',      label: 'Completed'     },
]

const PER_PAGE = 12

interface Props {
  overview: MissionOverview | null
  unavailable: boolean
  missions: MissionCard[]
  featured: MissionCard[]
  total:    number
}

function buildQuery(page: number, status: MissionStatus | 'all') {
  const params = new URLSearchParams({ page: String(page), perPage: String(PER_PAGE) })
  if (status !== 'all') params.set('status', status)
  return params.toString()
}

export function MissionsPage({ missions: initialMissions, total: initialTotal, unavailable, featured, overview }: Props) {
  const [activeStatus, setActiveStatus] = useState<MissionStatus | 'all'>('all')

  // Infinite scroll seeded with the SSR'd first page; the status filter is
  // applied at the database (see /api/missions) so we only load matching rows.
  const [missions, setMissions] = useState<MissionCard[]>(initialMissions)
  const [page,     setPage]     = useState(1)
  const [total,    setTotal]    = useState(initialTotal)
  const [loading,  setLoading]  = useState(false)

  const [failed, setFailed] = useState(unavailable)
  const request = useRef<AbortController | null>(null)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const reachedEnd = missions.length >= total

  useEffect(() => () => request.current?.abort(), [])

  const load = useCallback(async (next: number, status: typeof activeStatus) => {
    if (next > 1 && request.current) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setFailed(false)
    if (next === 1) {
      setMissions([])
      setPage(1)
      setTotal(0)
    }
    try {
      const res = await fetch(`/api/missions?${buildQuery(next, status)}`, { signal: controller.signal })
      if (!res.ok) throw new Error('Mission request failed')
      const data = await res.json()
      if (controller.signal.aborted) return
      const incoming: MissionCard[] = data.missions
      setMissions(prev => {
        if (next === 1) return incoming
        const seen = new Set(prev.map(m => m.id))
        return [...prev, ...incoming.filter(m => !seen.has(m.id))]
      })
      setPage(next)
      setTotal(data.total)
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      if (request.current === controller) {
        request.current = null
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || failed || loading || reachedEnd) return
    const obs = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) load(page + 1, activeStatus)
    }, { rootMargin: '600px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [load, activeStatus, failed, loading, reachedEnd, page])

  const switching = loading && missions.length === 0

  return (
    <div className={`container ${css.page}`}>
      <ControlHeader overview={overview} />
      <MissionSpotlight slides={featured} />
      {!!overview?.milestones.length && <UpcomingMilestones overview={overview} />}
      <section aria-labelledby="directory-heading" aria-busy={loading}>
        <div className={`section-head ${css.toolbar}`}>
          <h2 id="directory-heading" className="section-title">Mission directory</h2>
          <div className={`tags-row ${css.filters}`} role="group" aria-label="Filter by mission status">
            {STATUSES.map(s => (
              <button
                key={s.value}
                aria-pressed={activeStatus === s.value}
                className={`tag ${activeStatus === s.value ? 'active' : ''}`}
                onClick={() => {
                  const status = activeStatus === s.value ? 'all' : s.value
                  if (status === activeStatus) return
                  setActiveStatus(status)
                  load(1, status)
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {switching ? (
          <p style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)', fontSize: '0.9rem', letterSpacing: '0.05em' }}>Loading…</p>
        ) : missions.length === 0 && failed ? null : missions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0' }}>
            <p style={{ color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
              {activeStatus === 'all' ? 'No missions found.' : 'No missions with this status.'}
            </p>
          </div>
        ) : (
          <>
            <div className={`grid-3 ${css.grid}`}>
              {missions.map(mission => <MissionGridCard key={mission.id} mission={mission} />)}
            </div>

            {/* Infinite scroll: sentinel triggers the next page while more remain */}
            {!reachedEnd && <div ref={sentinelRef} aria-hidden style={{ height: '1px' }} />}

            {loading && (
              <p style={{ textAlign: 'center', marginTop: '2.5rem', color: 'var(--text-muted)', fontSize: '0.85rem', letterSpacing: '0.05em' }}>
                Loading more…
              </p>
            )}
            {reachedEnd && (
              <p style={{ textAlign: 'center', marginTop: '2.5rem', color: 'var(--text-muted)', fontSize: '0.85rem', letterSpacing: '0.05em' }}>
                You&rsquo;ve reached the end · {total} mission{total !== 1 ? 's' : ''}
              </p>
            )}
          </>
        )}
        {failed && (
          <div role="alert" style={{ textAlign: 'center', padding: '32px 0' }}>
            <p>{missions.length ? 'Could not load more missions.' : 'Mission data is temporarily unavailable.'}</p>
            <button className="btn btn-outline" onClick={() => load(missions.length ? page + 1 : 1, activeStatus)}>Try again</button>
          </div>
        )}
      </section>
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
