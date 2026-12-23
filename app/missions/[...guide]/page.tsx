import { MissionAnalytics } from '@/modules/missions/analytics/MissionAnalytics'
import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'
import { cardPath, guideLabels } from '@/modules/missions/services/missionShare'
import { GUIDE_FEED_PATH, GUIDE_FEED_TYPE } from '@/modules/missions/services/guideFeed'
import { buildBreadcrumbs, faqSchema } from '@/modules/seo/jsonLd'
import { getMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { guideLinks } from '@/modules/missions/services/missionGuides'
import { GuideLinks, Questions } from '@/modules/missions/components/GuideLinks'
import { MissionShare } from '@/modules/missions/components/MissionShare'
import { MissionImage } from '@/modules/missions/components/MissionControl'
import { ComparisonTable } from '@/modules/missions/components/ComparisonTable'
import { statusMeta, typeLabel } from '@/modules/missions/services/missionClassification'
import { REVIEW_LABELS } from '@/modules/missions/services/missionReview'
import css from '@/modules/missions/components/Guide.module.css'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ guide: string[] }> }

async function resolveGuide({ params }: Props) {
  const { guide } = await params
  if (guide.length > 2 || guide.some(s => !/^[a-z0-9-]+$/.test(s))) notFound()
  const all = await getMissionGuides()
  const page = all.find(g => g.path === '/missions/' + guide.join('/'))
  if (!page) notFound()
  return { page, all }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page } = await resolveGuide(props)
  const metadata = buildPageMetadata({
    path: page.path, title: page.seoTitle || page.title,
    description: page.seoDescription || page.intro, noindex: !page.indexable,
    fallbackImagePath: cardPath(page.path),
  })
  return { ...metadata, alternates: { ...metadata.alternates, types: { [GUIDE_FEED_TYPE]: GUIDE_FEED_PATH } } }
}

export default async function MissionGuidePage(props: Props) {
  const { page, all } = await resolveGuide(props)
  const { cards, title, path, questions, further, kind } = page
  const links = guideLinks(all.filter(g => g.path !== path && (g.kind === kind
    || g.cards.some(card => cards.some(m => m.id === card.id)))))
  const structured = [
    buildBreadcrumbs([{ name: 'Missions', path: '/missions' }, { name: title, path }], siteConfig),
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage',
      name: title, description: page.intro, url: siteConfig.url + path, inLanguage: 'en',
      mainEntity: {
        '@type': 'ItemList', numberOfItems: cards.length,
        itemListElement: cards.map((m, i) => ({
          '@type': 'ListItem', position: i + 1, name: m.name,
          url: siteConfig.url + '/mission/' + m.slug,
        })),
      },
    },
    faqSchema(questions),
  ]
  const yearLinks = kind === 'upcoming' && !page.year ? links.filter(l => l.kind === 'upcoming') : []
  const cover = cards.find(m => m.featuredImage) || cards[0]
  return (
    <article className={'container ' + css.page}>
      <MissionAnalytics path={path} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }} />
      <div className={css.tools}>
        <Link className={css.back} href="/missions"><ArrowLeft size={16} /> Mission Control</Link>
        <MissionShare label="Share guide" title={page.title} path={page.path} />
      </div>
      <header className={css.hero}>
        <div className={css.visual}>
          <MissionImage hero sizes="(max-width: 620px) 100vw, (max-width: 1200px) 64vw, 740px" mission={{ missionType: cover.missionType, featuredImage: cover.featuredImage }} />
        </div>
        <div>
          <small>{guideLabels[kind]}</small>
          <h1>{title}</h1>
          <p>{page.intro}</p>
          <a href="#missions">{kind === 'compare' ? 'Compare side by side' : 'View missions'} <ArrowRight size={17} /></a>
        </div>
      </header>
      <div className={css.focus}>
        <h2>{page.focus}</h2>
        <div><p>{page.explanation}</p>
          <a href={further[1]}>{further[0]} <ArrowUpRight size={16} /></a>
        </div>
      </div>
      <section id="missions" className={css.section}>
        <h2>{kind === 'compare' ? 'Side by side' : kind === 'upcoming' ? 'Launch targets' : 'Missions in this guide'}</h2>
        {kind === 'upcoming' && !page.year && <div className={css.years}>
          {yearLinks.length ? yearLinks.map(l => <a data-mission-action="guide" key={l.path} href={l.path}>{l.title} →</a>)
            : <p>No upcoming launch years have a current review. These missions are awaiting a schedule check.</p>}
        </div>}
        {kind === 'compare' ? (
          <div className={css.table}><ComparisonTable selected={cards} /></div>
        ) : cards.map(card => (
          <a data-mission-action="profile" key={card.id} className={css.row} href={'/mission/' + card.slug}>
            <div className={css.thumb}>
              <MissionImage sizes="(max-width: 620px) 68px, (max-width: 820px) 106px, 156px" mission={{ featuredImage: card.featuredImage, missionType: card.missionType }} />
            </div>
            <div>
              <small>{[card.agency?.shortName, typeLabel(card.missionType)].filter(Boolean).join(' · ')}</small>
              <h3>{card.name}</h3>
              <p>{card.destinations.join(' · ')}</p>
            </div>
            <div className={css.schedule}>
              <strong>{statusMeta(card.status).label}</strong>
              <p>{card.launchLabel}</p>
              <span>{REVIEW_LABELS[card.review]}</span>
            </div>
            <ArrowUpRight size={18} />
          </a>
        ))}
      </section>
      <section className={css.section}>
        <h2>Frequently asked questions</h2>
        <Questions questions={questions} />
      </section>
      <GuideLinks links={links.filter(link => !yearLinks.includes(link))} />
      <Link className="btn btn-outline" href="/missions#explorer">Explore all missions <ArrowRight size={16} /></Link>
    </article>
  )
}
