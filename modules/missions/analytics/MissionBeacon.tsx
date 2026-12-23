'use client'

import { useEffect, useRef } from 'react'
import { actions, channel, type Action } from './events'

// No storage or cross-page visitor ID. The document referrer only describes
// the original navigation, even after the Next router changes the page.
let firstView = true

export function recordAction(action: 'copy' | 'native' | 'compare') {
  document.dispatchEvent(new CustomEvent('mission-action', { detail: action }))
}

export function MissionBeacon({ path }: { path: string }) {
  const seen = useRef('')
  useEffect(() => {
    if (navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return
    const navigation = performance.getEntriesByType('navigation')[0]
    const entry = firstView && navigation && new URL(navigation.name).pathname === location.pathname
    const source = entry ? channel(document.referrer, location.origin,
      new URLSearchParams(location.search).get('utm_medium')) : 'internal'

    function send(action: Action) {
      void fetch('/api/analytics/missions', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, action, source }),
      }).catch(() => {})
    }
    function view() {
      if (document.visibilityState !== 'visible' || seen.current === path) return
      seen.current = path
      firstView = false
      send('view')
    }
    function click(e: MouseEvent) {
      if (!(e.target instanceof Element)) return
      const action = e.target.closest<HTMLElement>('[data-mission-action]')?.dataset.missionAction
      if (action && Object.hasOwn(actions, action)) send(action as Action)
    }
    function action(e: Event) { send((e as CustomEvent<Action>).detail) }

    view()
    document.addEventListener('visibilitychange', view)
    document.addEventListener('click', click, true)
    document.addEventListener('mission-action', action)
    return () => {
      document.removeEventListener('visibilitychange', view)
      document.removeEventListener('click', click, true)
      document.removeEventListener('mission-action', action)
    }
  }, [path])
  return null
}
