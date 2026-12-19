import type { DeepSpaceProbe } from '@/types/api'

export function formatAU(au: number): string {
  return au.toFixed(au < 1 ? 4 : 2)
}

export function formatSignalDelay(hours: number): string {
  const seconds = Math.round(hours * 3600)
  if (seconds < 60) return seconds ? `${seconds} sec` : '<1 sec'
  if (seconds < 3600) {
    const rest = seconds % 60
    return `${Math.floor(seconds / 60)} min` + (rest ? ` ${rest} sec` : '')
  }
  const minutes = Math.round(seconds / 60)
  return `${Math.floor(minutes / 60)} hr` + (minutes % 60 ? ` ${minutes % 60} min` : '')
}

export function sourceLabel(probe: DeepSpaceProbe) {
  return probe.liveData
    ? 'JPL Horizons · ' + new Date(probe.lastUpdated).toUTCString()
    : 'Reference estimate · ' + new Date(probe.lastUpdated).toLocaleDateString('en-US', {
        month: 'long', year: 'numeric', timeZone: 'UTC',
      })
}
