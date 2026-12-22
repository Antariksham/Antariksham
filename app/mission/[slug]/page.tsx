import { missionExtras } from '@/modules/missions/services/missionExtras'
import { getMissionBySlug } from '@/modules/missions/services/getMissions'
import { buildMissionMetadata } from '@/modules/missions/services/missionMetadata'
import { MissionSlugPage } from '@/modules/missions/components/MissionSlugPage'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

const LANG = 'en' as const

// Rendered dynamically (per request). The root layout reads headers(), so this
// route can't be statically pre-rendered/ISR-revalidated without throwing
// DYNAMIC_SERVER_USAGE — which meant a newly-published mission 500'd on-demand.
export const dynamic = 'force-dynamic'

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const mission = await getMissionBySlug((await params).slug, LANG)
  if (!mission) return { title: 'Mission Not Found' }
  return buildMissionMetadata(mission, LANG)
}

export default async function MissionPage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const mission = await getMissionBySlug((await params).slug, LANG)
  if (!mission) notFound()

  const extras = await missionExtras(mission, LANG)
  return <MissionSlugPage mission={mission} {...extras} lang={LANG} />
}
