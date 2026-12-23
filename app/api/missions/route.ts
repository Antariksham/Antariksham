import { NextRequest, NextResponse } from 'next/server'
import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { comparisonSlugs, PAGE_SIZE, readQuery } from '@/modules/missions/services/explorerQuery'
import { explore } from '@/modules/missions/services/missionExplorer'

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams
  const page = Math.min(1000000, Math.max(1, parseInt(params.get('page') || '', 10) || 1))
  const perPage = Math.min(24, Math.max(1, parseInt(params.get('perPage') || '', 10) || PAGE_SIZE))
  const catalogue = await getMissionCatalogue()
  if (!catalogue) return NextResponse.json({ error: 'Mission data temporarily unavailable.' },
    { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } })
  return NextResponse.json(explore(catalogue.entries, readQuery(params), comparisonSlugs(params), page, perPage),
    { headers: { 'Cache-Control': 'private, no-store' } })
}
