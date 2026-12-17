import { slimApodResponse, type ApodItem, type ApodWindow } from './apodArchive.ts'
import { fetchApods } from './apodFeed.ts'

/** SSR the first archive window. Render the unavailable state on upstream failure. */
export async function getApodWindow(win: ApodWindow): Promise<ApodItem[]> {
  try {
    return slimApodResponse(await fetchApods(win))
  } catch (err) {
    console.error('getApodWindow error:', err)
    return []
  }
}
