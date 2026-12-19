import { NextResponse } from 'next/server'
import { apiConfig } from '@/config/api'
import { createCrewLoader } from '@/modules/iss/services/crew'
import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  degreesLat,
  degreesLong,
} from 'satellite.js'
import { getTLE, type TLE } from '@/modules/iss/services/tle'

// Live proxy — must never be statically evaluated at build time (a no-store
// upstream fetch during prerender throws DYNAMIC_SERVER_USAGE).
export const dynamic = 'force-dynamic'

// The two lookups run in parallel, with 8s (orbit) and 4s (crew) deadlines.
export const maxDuration = 10
const getCrew = createCrewLoader(apiConfig.iss.crew)

function computePosition(tle: TLE) {
  const satrec = twoline2satrec(tle.line1, tle.line2)
  const now    = new Date()
  const pv     = propagate(satrec, now)
  if (!pv || !pv.position || !pv.velocity) throw new Error('propagation failed')

  const gmst = gstime(now)
  const geo  = eciToGeodetic(pv.position, gmst)
  const { x, y, z } = pv.velocity

  return {
    latitude:  degreesLat(geo.latitude),
    longitude: degreesLong(geo.longitude),
    altitude:  Math.round(geo.height),                       // km
    velocity:  Math.round(Math.sqrt(x * x + y * y + z * z) * 3600), // km/s -> km/h
    timestamp: Math.floor(now.getTime() / 1000),
  }
}

// Keep the combined response for existing clients. The tracker can refresh
// the roster independently, without slowing down five-second position updates.
export async function GET(request: Request) {
  const only = new URL(request.url).searchParams.get('only')
  if (only === 'crew') return NextResponse.json(await getCrew())

  try {
    const [tle, roster] = await Promise.all([
      getTLE(),
      only === 'position' ? null : getCrew(),
    ])
    return NextResponse.json({ position: computePosition(tle), ...roster })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'ISS position unavailable' }, { status: 503 })
  }
}
