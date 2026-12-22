import { getMissionOverview } from '@/modules/missions/services/getMissionOverview'
import { spotlightMissions } from '@/modules/missions/services/missionControl'
import { getMissions, getFeaturedMissions } from '@/modules/missions/services/getMissions'
import { MissionsPage } from '@/modules/missions/components/MissionsPage'
import type { Metadata } from 'next'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'

export const metadata: Metadata = buildPageMetadata({
  path:        '/missions',
  title:       'Mission Control · Space Missions',
  description: 'Explore space missions by status, discover featured spacecraft and find upcoming milestones from NASA, ISRO and other agencies.',
})

export const revalidate = 600

export default async function MissionsRoute() {
  const [{ missions, total, unavailable }, featured, overview] = await Promise.all([
    getMissions({ page: 1, perPage: 12 }),
    getFeaturedMissions(1),
    getMissionOverview(),
  ])

  return (
    <MissionsPage
      missions={missions}
      featured={spotlightMissions(featured, missions)}
      overview={overview}
      total={total}
      unavailable={unavailable}
    />
  )
}
