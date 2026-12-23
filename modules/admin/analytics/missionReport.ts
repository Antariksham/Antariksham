import { sources, actions, type MissionEvent } from '../../missions/analytics/events.ts'

function tally(items: string[]) {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item, (counts.get(item) || 0) + 1)
  return Array.from(counts, ([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

export function missionReport(events: MissionEvent[], truncated = false) {
  const pages = new Map<string, { path: string; views: number; external: number; search: number; clicks: number }>()
  const channels: string[] = []
  const interactions: string[] = []
  let external = 0
  let search = 0
  let guideClicks = 0
  for (const { action, path, source } of events) {
    const page = pages.get(path) ?? { path, views: 0, external: 0, search: 0, clicks: 0 }
    pages.set(path, page)
    if (action === 'view') {
      page.views++
      channels.push(sources[source])
      if (source !== 'internal' && source !== 'direct') {
        page.external++
        external++
      }
      if (source === 'search') {
        page.search++
        search++
      }
    } else {
      interactions.push(actions[action])
      if (action === 'profile') {
        page.clicks++
        if (path.startsWith('/missions/')) guideClicks++
      }
    }
  }
  return {
    truncated, total: events.length, views: channels.length, external, search, guideClicks,
    channels: tally(channels), interactions: tally(interactions),
    pages: Array.from(pages.values())
      .sort((a, b) => b.external - a.external || b.views - a.views || a.path.localeCompare(b.path))
      .slice(0, 12),
  }
}

export type MissionReport = ReturnType<typeof missionReport>
