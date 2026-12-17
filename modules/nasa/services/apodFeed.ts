import { DomUtils, parseDocument } from 'htmlparser2'
import { apiConfig } from '../../../config/api.ts'
import { daysBetween, isIsoDate, shiftIso, type ApodWindow } from './apodArchive.ts'

// NASA's APOD Basic guide: https://api.nasa.gov/assets/files/apod/APOD-APIs-and-RSS-info.pdf
const PAGE_LIMIT = 25
export const MAX_SPAN_DAYS = 60

function plainText(value: unknown) {
  if (typeof value !== 'string') return ''
  return DomUtils.innerText(parseDocument(value).children).replace(/\s+/g, ' ').trim()
}

function https(value: unknown): URL | null {
  if (typeof value !== 'string' || !/^(?:https?:\/\/|\/)/i.test(value.trim())) return null
  try {
    const url = new URL(value, 'https://science.nasa.gov/')
    if (url.protocol === 'http:') url.protocol = 'https:'
    return url.protocol === 'https:' && !url.username && !url.password ? url : null
  } catch { return null }
}

// The feed's "url" points at the *article*. Never use it as an image or iframe.
// Some video posts only supply a player in basic_html. Extract just the media
// attributes, never pass the document or its markup to clients.
function videoMedia(html: string, still: string | null, permalink: string) {
  const doc = parseDocument(html)
  const element = (tag: string) => DomUtils.getElementsByTagName(tag, doc, true, 1)[0]
  const video = element('video')
  const file = https(video?.attribs.src ?? (video && DomUtils.getElementsByTagName('source', video)[0]?.attribs.src))
  const poster = still ?? https(video?.attribs.poster)?.href ?? null
  if (file && /\.(mp4|webm|ogv)$/i.test(file.pathname)) {
    return { url: file.href, thumbnail_url: poster, playback: 'file' as const }
  }

  const frame = https(element('iframe')?.attribs.src)
  if (frame) {
    const youtube = /^(?:www\.)?youtube(?:-nocookie)?\.com$/.test(frame.hostname)
    const id = youtube && frame.pathname.match(/^\/embed\/([\w-]+)\/?$/)?.[1]
    const vimeo = frame.hostname === 'player.vimeo.com' && /^\/video\/\d+\/?$/.test(frame.pathname)
    if (id || vimeo) {
      return {
        url: frame.href, playback: 'embed' as const,
        thumbnail_url: poster ?? (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null),
      }
    }
  }
  return { url: permalink, thumbnail_url: poster, playback: 'link' as const }
}

export function normalizeApod(value: unknown) {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  if (!isIsoDate(row.date)) return null
  const article = https(row.permalink) ?? https(row.url)
  if (!article || !/(^|\.)nasa\.gov$/.test(article.hostname)) return null
  const permalink = article.href
  const html = typeof row.basic_html === 'string' ? row.basic_html : ''
  const hd = https(row.hdurl)?.href
  const still = hd && hd !== permalink ? hd : null
  const common = {
    date: row.date, title: plainText(row.title) || row.date, permalink,
    explanation: plainText(row.explanation).replace(/^Explanation\s*:\s*/i, ''),
    copyright: plainText(row.copyright) || plainText(row.credit) || null,
    service_version: 'apod-basic',
  }
  if (row.media_type === 'video' || row.media_type === 'iframe') {
    return { ...common, media_type: 'video', hdurl: null, ...videoMedia(html, still, permalink) }
  }
  if (row.media_type !== 'image') return null
  const image = still ?? https(DomUtils.getElementsByTagName('img', parseDocument(html), true, 1)[0]?.attribs.src)?.href
  if (!image || image === permalink) return null
  return { ...common, media_type: 'image', hdurl: image, url: image, playback: 'image' as const }
}

type Entry = NonNullable<ReturnType<typeof normalizeApod>>

// Split inclusive ranges into at most 25 calendar days each. No dependency on
// total-page headers, and a missing day's post cannot move another page's bounds.
function requests(win?: ApodWindow) {
  const base = new URL(apiConfig.nasa.apod)
  if (!win) {
    base.searchParams.set('per_page', '1')
    return [base]
  }
  const end = win.end ?? new Date().toISOString().slice(0, 10)
  const span = daysBetween(win.start, end)
  if (span > MAX_SPAN_DAYS) throw new RangeError('APOD range too wide')
  const urls: URL[] = []
  const code = (iso: string) => iso.slice(2).replace(/-/g, '')
  for (let offset = 0; offset <= span; offset += PAGE_LIMIT) {
    const url = new URL(base)
    url.searchParams.set('per_page', String(PAGE_LIMIT))
    url.searchParams.set('date_from', code(shiftIso(win.start, offset)))
    const last = Math.min(offset + PAGE_LIMIT - 1, span)
    if (last < span || win.end) url.searchParams.set('date_to', code(shiftIso(win.start, last)))
    urls.push(url)
  }
  return urls
}

export async function fetchApods(win?: ApodWindow, fresh = false): Promise<Entry[]> {
  const signal = AbortSignal.timeout(8000)
  const pages = await Promise.all(requests(win).map(async url => {
    const res = await fetch(url, fresh
      ? { cache: 'no-store', signal }
      : { next: { revalidate: apiConfig.cache.apod }, signal })
    if (!res.ok) throw new Error(`APOD Basic returned ${res.status}`)
    const json: unknown = await res.json()
    const rows = Array.isArray(json) ? json : [json]
    const entries = rows.map(normalizeApod).filter((item): item is Entry => item !== null)
    if (rows.length && !entries.length) throw new Error('Invalid APOD response')
    return entries
  }))
  const byDate = new Map<string, Entry>()
  for (const entry of pages.flat()) {
    if (win && (entry.date < win.start || (win.end && entry.date > win.end))) continue
    byDate.set(entry.date, entry)
  }
  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date))
}
