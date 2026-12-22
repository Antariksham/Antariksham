import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { comparisonSlugs, DEFAULT_QUERY, readQuery } from '@/modules/missions/services/explorerQuery'
import { optionalMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { guideLinks } from '@/modules/missions/services/missionGuides'
import { GuideLinks } from '@/modules/missions/components/GuideLinks'
import { ogCardPath } from '@/modules/seo/socialMeta'
import { explore } from '@/modules/missions/services/missionExplorer'
import { MissionsPage } from '@/modules/missions/components/MissionsPage'
import type { Metadata } from 'next'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = await searchParams
  return buildPageMetadata({
    path: '/missions',
    title: 'Space Missions — NASA, ISRO and Upcoming Launches',
    description: 'Search and compare missions from NASA, ISRO and other agencies. Explore spacecraft by destination, launch year and mission status.',
    noindex: Object.keys(query).some(k => Object.hasOwn(DEFAULT_QUERY, k) || k === 'compare' || k === 'page'),
    fallbackImagePath: ogCardPath({ title: 'Space missions', eyebrow: 'Mission Control', footer: 'NASA, ISRO and upcoming launches' }),
  })
}

export const revalidate = 600

export default async function MissionsRoute({ searchParams }: Props) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value) params.set(key, Array.isArray(value) ? value[0] : value)
  }
  const query = readQuery(params)
  const [catalogue, published] = await Promise.all([getMissionCatalogue(), optionalMissionGuides()])
  const initial = catalogue ? explore(catalogue.entries, query, comparisonSlugs(params)) : null
  const guides = guideLinks(published)
  return (
    <MissionsPage
      guides={guides.length ? <GuideLinks links={guides} /> : null}
      query={query}
      initial={initial}
      featured={catalogue?.featured ?? []}
      overview={catalogue?.overview ?? null}
    />
  )
}
