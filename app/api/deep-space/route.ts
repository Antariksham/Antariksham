import { NextResponse } from 'next/server'
import { loadDeepSpace } from '@/modules/deepspace/services/getDeepSpace'

export const dynamic = 'force-dynamic'
export const maxDuration = 15

// Share the sequential JPL lookup across concurrent requests on this instance.
let pending: ReturnType<typeof loadDeepSpace> | undefined

export async function GET() {
  pending ??= loadDeepSpace().finally(() => { pending = undefined })
  const probes = await pending
  const ttl = probes.every(probe => probe.liveData) ? 3600 : 300
  return NextResponse.json(
    { probes, updatedAt: new Date().toISOString() },
    { headers: { 'Cache-Control': `public, s-maxage=${ttl}, stale-while-revalidate=300` } },
  )
}
