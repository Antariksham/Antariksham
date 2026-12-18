'use client'

import { useEffect, useState } from 'react'
import { readIssSpeed, readProbeStatus } from '../services/statusStrip'

// An unresponsive feed must not hold up the other card or overlap its next poll.
function useFeed<T>(url: string, read: (payload: unknown) => T | null) {
  const [value, setValue] = useState<T | null>(null)

  useEffect(() => {
    let disposed = false
    let controller: AbortController
    let next: ReturnType<typeof setTimeout>

    async function refresh() {
      controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 15_000)
      try {
        const response = await fetch(url, { signal: controller.signal })
        const data = response.ok ? read(await response.json()) : null
        if (!disposed) setValue(data)
      } catch {
        if (!disposed) setValue(null)
      } finally {
        clearTimeout(timeout)
        if (!disposed) next = setTimeout(refresh, 30_000)
      }
    }

    refresh()
    return () => {
      disposed = true
      controller.abort()
      clearTimeout(next)
    }
  }, [url, read])

  return value
}

export function StatusStrip() {
  const issSpeed = useFeed('/api/iss?only=position', readIssSpeed)
  const space = useFeed('/api/deep-space', readProbeStatus)

  const items = [
    {
      icon:      '🛸',
      label:     'ISS Speed',
      value:     issSpeed ?? 'Open tracker',
      sub:       issSpeed
        ? <><span aria-hidden="true" style={{ color: 'var(--green)' }}>●</span> Live tracking</>
        : 'Space station',
      href:      '/live/iss-tracker',
    },
    {
      icon:      '🚀',
      label:     'Next Launch',
      value:     'View Schedule',
      sub:       'Launch Library 2',
      href:      '/live/launches',
    },
    {
      icon:      '🌌',
      label:     'NASA APOD',
      value:     "Today's Image",
      sub:       'Updated daily',
      href:      '/live/apod',
    },
    {
      icon:      '🛰️',
      label:     'Voyager 1',
      value:     space?.voyager?.value ?? 'Open tracker',
      sub:       space?.voyager?.sub ?? 'Interstellar mission',
      href:      '/live/deep-space/voyager-1',
    },
    {
      icon:      '🌍',
      label:     'Deep Space',
      value:     space?.count ?? 'Open tracker',
      sub:       'Mission tracking',
      href:      '/live/deep-space',
    },
  ]

  return (
    <div style={{ borderTop: '1px solid rgba(var(--ink),0.1)', borderBottom: '1px solid rgba(var(--ink),0.1)', background: 'var(--black)', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', padding: '0 24px', minWidth: 'max-content' }}>
        {items.map((item, i) => (
          <a
            key={item.label}
            href={item.href}
            style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '14px', padding: '20px 28px 20px 0', marginRight: '28px', borderRight: i < items.length - 1 ? '1px solid rgba(var(--ink),0.08)' : 'none', whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(var(--ink),0.06)', border: '1px solid rgba(var(--ink),0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '19px', flexShrink: 0 }}>
              {item.icon}
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.65)', marginBottom: '2px' }}>
                {item.label}
              </div>
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: '16px', fontWeight: 500, color: 'var(--white)', marginBottom: '2px' }}>
                {item.value}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--dim)' }}>
                {item.sub}
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
