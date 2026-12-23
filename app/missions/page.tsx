import { MissionAnalytics } from '@/modules/missions/analytics/MissionAnalytics'
import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { comparisonSlugs, DEFAULT_QUERY, readQuery } from '@/modules/missions/services/explorerQuery'
import { optionalMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { guideLinks } from '@/modules/missions/services/missionGuides'
import { GuideLinks } from '@/modules/missions/components/GuideLinks'
import { cardPath, resolveComparison } from '@/modules/missions/services/missionShare'
import { GUIDE_FEED_PATH, GUIDE_FEED_TYPE } from '@/modules/missions/services/guideFeed'
import { ogCardPath } from '@/modules/seo/socialMeta'
import { explore } from '@/modules/missions/services/missionExplorer'
import { MissionsPage } from '@/modules/missions/components/MissionsPage'
import type { Metadata } from 'next'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = await searchParams
  if (typeof query.compare === 'string') {
    const slugs = comparisonSlugs(new URLSearchParams({ compare: query.compare }))
    const catalogue = slugs.length >= 2 && await getMissionCatalogue()
    const copy = catalogue && resolveComparison(slugs, catalogue.entries)
    if (copy) return buildPageMetadata({
      path: copy.path, canonical: '/missions', noindex: true,
      title: copy.title, description: copy.detail, fallbackImagePath: cardPath(copy.path),
    })
  }
  const metadata = buildPageMetadata({
    path: '/missions',
    title: 'Space Missions — NASA, ISRO and Upcoming Launches',
    description: 'Search and compare missions from NASA, ISRO and other agencies. Explore spacecraft by destination, launch year and mission status.',
    noindex: Object.keys(query).some(k => Object.hasOwn(DEFAULT_QUERY, k) || k === 'compare' || k === 'page'),
    fallbackImagePath: ogCardPath({ title: 'Space missions', eyebrow: 'Mission Control', footer: 'NASA, ISRO and upcoming launches' }),
  })
  return { ...metadata, alternates: { ...metadata.alternates, types: { [GUIDE_FEED_TYPE]: GUIDE_FEED_PATH } } }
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
    <>
      {initial && <MissionAnalytics path="/missions" />}
      <MissionsPage
        guides={guides.length ? <GuideLinks links={guides} feed /> : null}
        query={query}
        initial={initial}
        featured={catalogue?.featured ?? []}
        overview={catalogue?.overview ?? null}
      />
    </>
  )
}
