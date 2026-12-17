import type { NASAApod } from '@/types/api'
import { fetchApods } from './apodFeed.ts'

export async function getAPOD(): Promise<NASAApod | null> {
  try {
    const [item] = await fetchApods()
    if (!item) return null
    return {
      date: item.date, title: item.title, explanation: item.explanation,
      url: item.url, hdurl: item.hdurl, mediaType: item.media_type,
      copyright: item.copyright, serviceVersion: item.service_version,
      playback: item.playback, sourceUrl: item.permalink,
    }
  } catch (err) {
    console.error('getAPOD error:', err)
    return null
  }
}
