'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { apiConfig } from '@/config/api'
import type { ISSRoster } from '@/types/api'

const unavailable: ISSRoster = { crew: [], crewStatus: 'unavailable', crewCheckedAt: null }

export function ISSCrewPanel() {
  const [roster, setRoster] = useState<ISSRoster | null>(null)

  useEffect(() => {
    let stopped = false
    let controller: AbortController
    let timer: ReturnType<typeof setTimeout>

    async function load() {
      controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 9000)
      try {
        const res = await fetch('/api/iss?only=crew', { signal: controller.signal })
        const data = res.ok ? await res.json() : null
        if (!stopped) setRoster(Array.isArray(data?.crew) && data.crew.length ? data : unavailable)
      } catch {
        if (!stopped) setRoster(unavailable)
      } finally {
        clearTimeout(timeout)
        if (!stopped) timer = setTimeout(load, 5 * 60_000)
      }
    }

    load()
    return () => {
      stopped = true
      controller.abort()
      clearTimeout(timer)
    }
  }, [])

  const crew = roster?.crew ?? []
  const cached = roster?.crewStatus === 'stale'

  return (
    <section aria-labelledby="iss-crew">
      <h2 id="iss-crew" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, color: 'var(--white)', marginBottom: 8 }}>
        <Users size={19} color="var(--accent)" aria-hidden="true" />
        {cached ? 'Last known ISS crew' : 'ISS crew'}{crew.length > 0 && ` · ${crew.length}`}
      </h2>
      <p role="status" style={{ color: 'var(--dim)', fontSize: 13, marginBottom: 16 }}>
        {!roster && 'Checking the crew list…'}
        {roster?.crewStatus === 'unavailable' && 'Crew list unavailable. We’ll retry automatically.'}
        {cached && 'Refresh failed. Showing a saved list. '}
        {roster?.crewCheckedAt && (
          <>Last checked <time dateTime={roster.crewCheckedAt}>{new Date(roster.crewCheckedAt).toUTCString()}</time></>
        )}
      </p>
      {crew.length > 0 && (
        <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 12, listStyle: 'none', padding: 0 }}>
          {crew.map(member => (
            <li key={member.name} style={{ padding: '16px 18px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', overflowWrap: 'anywhere' }}>
              <strong style={{ display: 'block', fontSize: 16, color: 'var(--white)' }}>{member.name}</strong>
              <div style={{ color: 'var(--dim)', fontSize: 14, marginTop: 4 }}>
                {[member.role, member.agency].filter(Boolean).join(' · ') || member.craft}
              </div>
              {member.spacecraft && <div style={{ color: 'var(--accent)', fontSize: 13, marginTop: 10 }}>{member.spacecraft}</div>}
            </li>
          ))}
        </ul>
      )}
      <p style={{ marginTop: 14, color: 'var(--dim)', fontSize: 13 }}>
        <a href={apiConfig.iss.crewSource} style={{ color: 'var(--accent)', textDecoration: 'underline' }}>People in Space</a>
        {' '}is community maintained. Crew changes may take time to appear.
      </p>
    </section>
  )
}
