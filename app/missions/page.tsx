import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { comparisonSlugs, readQuery } from '@/modules/missions/services/explorerQuery'
import { explore } from '@/modules/missions/services/missionExplorer'
import { MissionsPage } from '@/modules/missions/components/MissionsPage'
import type { Metadata } from 'next'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'

export const metadata: Metadata = buildPageMetadata({
  path:        '/missions',
  title:       'Mission Control · Space Missions',
  description: 'Search and compare missions from NASA, ISRO and other agencies. Explore spacecraft by destination, launch year and mission status.',
})

export const revalidate = 600

export default async function MissionsRoute({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value) params.set(key, Array.isArray(value) ? value[0] : value)
  }
  const query = readQuery(params)
  const catalogue = await getMissionCatalogue()
  const initial = catalogue ? explore(catalogue.entries, query, comparisonSlugs(params)) : null
  return (
    <MissionsPage
      query={query}
      initial={initial}
      featured={catalogue?.featured ?? []}
      overview={catalogue?.overview ?? null}
    />
  )
}
