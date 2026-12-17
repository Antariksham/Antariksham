import { NextResponse } from 'next/server'
import {
  APOD_EPOCH, daysBetween, isIsoDate, slimApodResponse,
} from '@/modules/nasa/services/apodArchive'

import { fetchApods, MAX_SPAN_DAYS } from '@/modules/nasa/services/apodFeed'

export const dynamic = 'force-dynamic'
export const maxDuration = 10

/**
 * Past windows are immutable once published, so they can be cached hard;
 * the open-ended "latest" window gains an entry each day.
 */
const TTL_CLOSED_MS = 24 * 60 * 60 * 1000
const TTL_OPEN_MS   = 60 * 60 * 1000
const CACHE_MAX_KEYS = 60
const cache = new Map<string, { ts: number; ttl: number; body: unknown }>()

function cacheGet(key: string): unknown | null {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.ts > hit.ttl) { cache.delete(key); return null }
  return hit.body
}

function cacheSet(key: string, body: unknown, ttl: number) {
  if (cache.size >= CACHE_MAX_KEYS) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(key, { ts: Date.now(), ttl, body })
}

/**
 * GET /api/apod?start=YYYY-MM-DD[&end=YYYY-MM-DD]
 *
 * Returns { items } newest first. Omit end for the latest published entries.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const start = searchParams.get('start')
  const endRaw = searchParams.get('end')

  if (!isIsoDate(start) || start < APOD_EPOCH) {
    return NextResponse.json(
      { error: `start must be an ISO date on or after ${APOD_EPOCH}` },
      { status: 400 },
    )
  }
  const end = endRaw === null || endRaw === '' ? null : endRaw
  if (end !== null && (!isIsoDate(end) || end < start)) {
    return NextResponse.json({ error: 'end must be an ISO date not before start' }, { status: 400 })
  }
  const through = end ?? new Date().toISOString().slice(0, 10)
  if (daysBetween(start, through) > MAX_SPAN_DAYS) {
    return NextResponse.json({ error: `range may not exceed ${MAX_SPAN_DAYS} days` }, { status: 400 })
  }

  const key = `${start}|${end ?? ''}`
  const cached = cacheGet(key)
  if (cached) return NextResponse.json(cached)

  try {
    const body = { items: slimApodResponse(await fetchApods({ start, end }, true)) }
    cacheSet(key, body, end === null ? TTL_OPEN_MS : TTL_CLOSED_MS)
    return NextResponse.json(body)
  } catch (err) {
    console.error('APOD archive error:', err)
    return NextResponse.json({ error: 'APOD archive unavailable' }, { status: 503 })
  }
}
