import { MissionAnalytics } from '@/modules/missions/analytics/MissionAnalytics'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays, ChevronDown, Columns2, FileText, Navigation, PlayCircle, ShieldCheck } from 'lucide-react'
import type { Mission, MissionCard, MissionReport, MissionTimeline } from '@/types/mission'
import type { SearchArticleResult } from '@/modules/search/services/search'
import { PROBE_FACTS } from '@/modules/deepspace/services/probeFacts'
import { LanguageToggle } from '@/components/LanguageToggle'
import { sectionHref, articleHref, HI_SANS, type LanguageCode } from '@/lib/i18n'
import { formatDate } from '@/lib/utils'
import { missionQuestions, type GuideLink } from '../services/missionGuides'
import { GuideLinks, Questions } from './GuideLinks'
import { buildMissionJsonLd, buildBreadcrumbs, faqSchema } from '@/modules/seo/jsonLd'
import { siteConfig } from '@/config/site'
import { statusMeta, typeLabel } from '../services/missionClassification'
import { timelineStatusMeta, timelineImportanceMeta } from '../services/missionTimeline'
import { launchSuccessMeta } from '../services/missionLaunch'
import { preciseLaunch, REVIEW_LABELS } from '../services/missionReview'
import { externalUrl, REPORT_KINDS } from '../services/missionReports'
import { displayTimeline, journeyStops, missionClock } from '../services/missionDetail'
import type { SpecTextKey } from '../services/missionSpecifications'
import { MissionShare } from './MissionShare'
import { MissionImage } from './MissionControl'
import { MissionReviewPanel } from './MissionReviewPanel'
import { Asset, Attribution, FlightClock, MissionGallery, MissionJourney, SectionNav } from './MissionInteractions'
import css from './MissionDetail.module.css'

const specs: [SpecTextKey, string][] = [
  ['spacecraftName', 'Spacecraft'], ['manufacturer', 'Manufacturer'], ['program', 'Program'],
  ['missionFamily', 'Mission family'], ['launchVehicle', 'Launch vehicle'], ['orbitType', 'Orbit'],
  ['dimensions', 'Dimensions'], ['propulsion', 'Propulsion'], ['launchMass', 'Launch mass'],
  ['dryMass', 'Dry mass'], ['payloadMass', 'Payload mass'], ['missionDuration', 'Mission duration'],
  ['expectedLifetime', 'Expected lifetime'], ['powerSource', 'Power source'], ['powerOutput', 'Power output'],
  ['communicationSystem', 'Communications'], ['primaryPayload', 'Primary payload'],
  ['secondaryPayload', 'Secondary payload'], ['budget', 'Budget'],
]

type Fact = [string, string | null | undefined]
function Facts({ rows }: { rows: Fact[] }) {
  return <dl className={css.facts}>{rows.map(([label, value]) =>
    value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

function Reference({ href, children }: { href?: string | null; children: ReactNode }) {
  const url = externalUrl(href)
  return url ? <a data-mission-action="reference" className={css.reference} href={url} target="_blank" rel="noopener noreferrer">
    {children}<ArrowUpRight size={15} aria-hidden />
  </a> : null
}

function Reports({ items }: { items: MissionReport[] }) {
  return items.map((item, i) => (
    <article className={css.report} key={i}>
      <small>{REPORT_KINDS[item.kind]} · <time dateTime={item.date}>{formatDate(item.date)}</time></small>
      <h3>{item.title}</h3>
      {item.summary && <p>{item.summary}</p>}
      <Reference href={item.url}>{new URL(item.url).hostname}</Reference>
    </article>
  ))
}

function Timeline({ events }: { events: MissionTimeline[] }) {
  return <ol className={css.timeline}>
    {events.map((event, i) => {
      const meta = event.status && timelineStatusMeta(event.status)
      const body = event.description || event.detailedDescription || event.location || event.eventType
        || ['major', 'critical'].includes(event.importance || '') || externalUrl(event.image)
        || externalUrl(event.sourceUrl) || externalUrl(event.videoUrl)
      const header = <>
        <span className={css.eventMeta}>
          <i style={{ background: meta?.color || 'var(--dim)' }} />
          {[event.date, event.time, event.timezone].filter(Boolean).join(' · ') || 'Date pending'}
          {meta && <b>{meta.label}</b>}
        </span>
        <strong>{event.title || event.eventType || 'Milestone'}</strong>
        {body && <ChevronDown size={19} aria-hidden />}
      </>
      return <li key={i}>
        {body ? <details open={event.status === 'in-progress'}>
          <summary>{header}</summary>
          <div className={css.eventBody}>
            <small>{[event.eventType, event.location, ['major', 'critical'].includes(event.importance || '')
              && timelineImportanceMeta(event.importance!).label].filter(Boolean).join(' · ')}</small>
            {event.description && <p>{event.description}</p>}
            {event.detailedDescription && <p>{event.detailedDescription}</p>}
            {externalUrl(event.image) && <Asset url={event.image!} alt={event.title} />}
            <div className={css.inline}>
              <Reference href={event.sourceUrl}>Event source</Reference>
              <Reference href={event.videoUrl}><PlayCircle size={16} />Watch video</Reference>
            </div>
          </div>
        </details> : <div>{header}</div>}
      </li>
    })}
  </ol>
}

function Related({ mission, cards, lang }: { mission: Mission; cards: MissionCard[]; lang: LanguageCode }) {
  return <div className={'grid-3 ' + css.related}>
    {cards.map(card => <article key={card.id} className="card">
      <a data-mission-action="profile" href={sectionHref('missions', card.slug, lang)}>
        <div className={css.thumb}><MissionImage mission={card} /></div>
        <small>{[card.agency?.shortName, statusMeta(card.status).label].filter(Boolean).join(' · ')}</small>
        <h3>{card.name} <ArrowUpRight size={17} /></h3>
      </a>
      <a className={css.compare} aria-label={'Compare with ' + card.name}
        href={'/missions?' + new URLSearchParams({ compare: [mission.slug, card.slug].join(',') })}>
        <Columns2 size={16} /> Compare
      </a>
    </article>)}
  </div>
}

interface Props {
  mission: Mission
  related: MissionCard[]
  articles?: SearchArticleResult[]
  guides?: GuideLink[]
  lang?: LanguageCode
}

export function MissionSlugPage({ mission: m, related, articles = [], guides = [], lang = 'en' }: Props) {
  const { identity, classification, specifications, objectives, media, launch, agency } = m
  const hi = lang === 'hi'
  const status = statusMeta(classification.status)
  const exact = preciseLaunch(m.review, m.status, m.reviewState)
  const clock = missionClock(m)
  const stops = journeyStops(m)
  const events = displayTimeline(m)
  const probe = Object.hasOwn(PROBE_FACTS, m.slug) ? PROBE_FACTS[m.slug] : null
  const tracker = '/live/deep-space/' + m.slug
  const images = [media.hero, media.banner, ...media.gallery, ...media.infographics, ...media.animations]
    .filter(item => externalUrl(item.url))
  const resources = [...media.videos, ...media.documents].filter(item => externalUrl(item.url))
  const findings = m.reports.filter(r => r.kind !== 'update')
  const updates = m.reports.filter(r => r.kind === 'update')
  const goals: [string, string[]][] = [
    ['Scientific questions', objectives.scientificQuestions], ['Secondary objectives', objectives.secondary],
    ['Technology demonstrations', objectives.technologyDemos], ['Expected discoveries', objectives.expectedDiscoveries],
  ]
  const launchWindow = !['tbd', 'month', 'year'].includes(m.review.schedule) && (launch.windowStart || launch.windowEnd)
    ? [launch.windowStart, launch.windowEnd].map(d => d.replace('T', ' ') || '…').join(' → ') : ''
  const launchFacts: Fact[] = [
    ['Launch site', launch.site], ['Pad', launch.pad], ['Provider', launch.provider],
    ['Rocket', launch.rocket], ['Country', launch.country], ['Mission number', launch.missionNumber],
    ['Launch time', exact ? launch.time : ''], ['Launch window', launchWindow],
    ['Launch outcome', launch.success === 'unknown' ? '' : launchSuccessMeta(launch.success).label],
  ]
  const technical: Fact[] = specs.map(([key, label]) => [label, specifications[key]])
  const guide = probe && !specifications.instruments.length ? probe : null
  const instruments = guide ? guide.instruments : specifications.instruments
  const agencyLogo = media.agencyLogo.url || agency?.logoUrl
  const aliases = [identity.acronym, identity.shortName, identity.alias].filter(v => v && v !== m.name)
  const lead = m.language === 'en' ? identity.summary : ''
  const citations = Array.from(new Set([...m.review.sources.map(s => s.url), ...m.reports.map(r => r.url),
    ...events.map(e => externalUrl(e.sourceUrl)).filter(Boolean)]))
  const questions = m.language === 'en' ? missionQuestions(m) : []
  const structured = [
    buildMissionJsonLd({
      name: m.name, slug: m.slug, language: m.language, description: m.description,
      featuredImage: m.featuredImage, launchDate: exact ? m.launchDate : null,
      destination: classification.destinations[0], agencyName: agency?.name || null,
      summary: lead, website: externalUrl(identity.website), wikipedia: externalUrl(identity.wikipedia),
      updatedAt: m.updatedAt, citations,
    }, siteConfig),
    buildBreadcrumbs([{ name: 'Missions', path: '/missions' },
      { name: m.name, path: sectionHref('missions', m.slug, m.language) }], siteConfig),
    faqSchema(questions),
  ].filter(Boolean)

  // A single ordered list drives both the anchored sections and their navigation.
  const sections: { id: string; label: string; heading: string; content: ReactNode }[] = []
  function add(id: string, label: string, heading: string, content: ReactNode) {
    sections.push({ id, label, heading, content })
  }

  add('overview', 'Overview', 'Mission overview', <div className={css.overview}>
    <div>
      {lead && lead !== m.description && <p className={css.lead}>{lead}</p>}
      <p>{m.description}</p>
      {identity.motto && <p><em>“{identity.motto}”</em></p>}
      <div className={css.inline}>
        <Reference href={identity.website}>Mission website</Reference>
        {probe && <a href={tracker}><Navigation size={16} /> Deep space tracker</a>}
        {externalUrl(launch.livestreamUrl) && <Reference href={launch.livestreamUrl}><PlayCircle size={17} />Launch broadcast</Reference>}
      </div>
    </div>
    <Facts rows={[
      ['Lead agency', agency?.name], ['Mission type', classification.types.map(typeLabel).join(' · ')],
      ['Destination', classification.destinations.join(' · ')], ['Launch', m.launchLabel],
      ['Also known as', Array.from(new Set(aliases)).join(' · ')],
    ]} />
  </div>)

  if (stops.length > 1) add('journey', 'Journey', 'Mission journey', <>
    <p className={css.note}>Illustrative route. Distances and sizes are schematic. Select a stage to explore it.</p>
    <MissionJourney stops={stops} />
  </>)

  if (events.length || launchFacts.some(([, v]) => v)) add('timeline', 'Timeline', 'Mission timeline', <>
    {launchFacts.some(([, v]) => v) && <Facts rows={launchFacts} />}
    {!!events.length && <Timeline events={events} />}
  </>)

  if (technical.some(([, v]) => v) || instruments.length) add('spacecraft', 'Spacecraft', 'Spacecraft & instruments', <>
    {technical.some(([, v]) => v) && <Facts rows={technical} />}
    {!!instruments.length && <>
      {guide && <p className={css.note}>Selected instruments from the <a href={tracker}>Antariksham deep space guide</a>.</p>}
      <ul className={css.instruments}>{instruments.map(name => {
        const [title, description] = guide ? name.split(' — ') : [name, Object.hasOwn(specifications.instrumentNotes, name) && specifications.instrumentNotes[name]]
        return <li key={name}><strong>{title}</strong>{description && <p>{description}</p>}</li>
      })}</ul>
    </>}
  </>)

  if (identity.objective || goals.some(([, v]) => v.length) || objectives.significance || findings.length)
    add('science', 'Science', 'Science & discoveries', <>
      {identity.objective && <p className={css.lead}>{identity.objective}</p>}
      <div className={css.goals}>
        {goals.map(([label, items]) => items.length > 0 && <div key={label}>
          <h3>{label}</h3><ul>{items.map((v, i) => <li key={i}>{v}</li>)}</ul>
        </div>)}
      </div>
      {objectives.significance && <div className={css.significance}><h3>Why it matters</h3><p>{objectives.significance}</p></div>}
      <Reports items={findings} />
    </>)

  if (updates.length || articles.length) add('updates', 'Updates', 'Mission updates', <>
    <Reports items={updates} />
    {articles.length > 0 && <div className={css.coverage}><h3>Antariksham coverage</h3>
      {articles.map(a => <a key={a.id} href={articleHref(a.slug, lang)}>
        <BookOpen size={18} /><span>{a.title}</span>{a.publishedAt && <time dateTime={a.publishedAt}>{formatDate(a.publishedAt.slice(0, 10))}</time>}<ArrowUpRight size={17} />
      </a>)}
    </div>}
  </>)

  if (images.length || resources.length) add('media', 'Media', 'Mission media', <>
    {!!images.length && <MissionGallery images={images} name={m.name} />}
    {resources.map((item, i) => {
      const video = media.videos.includes(item)
      return <div className={css.report} key={i}>
        <Reference href={item.url}>{video ? <PlayCircle size={18} /> : <FileText size={18} />}
          {item.caption || (video ? 'Watch video' : 'Open document')}
        </Reference>
        <Attribution item={{ ...item, caption: '' }} />
      </div>
    })}
  </>)

  if (questions.length) add('faq', 'FAQ', 'Frequently asked questions', <Questions questions={questions} />)

  add('sources', 'Sources', hi ? 'स्रोत और समीक्षा' : 'Sources & review', <>
    <MissionReviewPanel mission={m} hi={hi} />
    {m.updatedAt && <p className={css.note}>Page updated <time dateTime={m.updatedAt}>{formatDate(m.updatedAt.slice(0, 10))}</time></p>}
    <div className={css.inline}>
      <Reference href={identity.website}>Official website</Reference>
      <Reference href={identity.pressKit}>Press kit</Reference>
      <Reference href={identity.wikipedia}>Wikipedia</Reference>
    </div>
    {agency && <div className={css.agency}>
      {agencyLogo && <Asset url={agencyLogo} alt={media.agencyLogo.alt || agency.name} icon />}
      <div><small>Lead agency{agency.country && ' · ' + agency.country}</small>
        <h3>{agency.name}</h3>
        {agency.description && <p>{agency.description}</p>}
        <Reference href={agency.websiteUrl}>Agency website</Reference>
      </div>
    </div>}
    {m.collaborators.map(c => <div key={c.role + c.agency.id} className={css.report}>
      <small>{{ partner: 'Partner agency', commercial: 'Commercial partner', institution: 'Scientific institution' }[c.role]} · {c.agency.country}</small>
      <h3>{externalUrl(c.agency.websiteUrl) ? <Reference href={c.agency.websiteUrl}>{c.agency.name}</Reference> : c.agency.name}</h3>
    </div>)}
  </>)

  if (related.length) add('related', 'Related', 'Related missions', <Related mission={m} cards={related} lang={lang} />)

  return (
    <article className={'container ' + css.page} lang={lang} style={hi ? { fontFamily: HI_SANS } : undefined}>
      <MissionAnalytics path={sectionHref('missions', m.slug, m.language)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }} />
      <div className={css.top}>
        <Link href="/missions#explorer"><ArrowLeft size={16} /> Mission explorer</Link>
        <div className={css.tools}>
          <LanguageToggle current={m.language} available={m.availableLanguages} hrefFor={c => sectionHref('missions', m.slug, c)} />
          <MissionShare label="Share mission" title={m.name} path={sectionHref('missions', m.slug, m.language)} />
        </div>
      </div>
      <header className={css.hero}>
        <div className={css.visual}>
          <MissionImage hero sizes="(max-width: 660px) 100vw, (max-width: 1200px) 69vw, 800px" alt={media.hero.alt || m.name} mission={{ missionType: m.missionType, featuredImage: m.featuredImage }} />
        </div>
        <div className={css.heroText}>
          <div className={css.eyebrow}>
            {agencyLogo && <Asset url={agencyLogo} alt={media.agencyLogo.alt || agency?.name || ''} icon />}
            <span>{[agency?.shortName || agency?.name, typeLabel(classification.types[0] || m.missionType)].filter(Boolean).join('  /  ')}</span>
            <b><i style={{ background: status.color }} />{status.label}</b>
          </div>
          <h1>{m.name}</h1>
          {identity.subtitle && <p>{identity.subtitle}</p>}
          <div className={css.heroFacts}>
            {classification.destinations[0] && <span><Navigation size={16} />{classification.destinations[0]}</span>}
            {m.launchLabel && <span><CalendarDays size={16} />{m.launchLabel}</span>}
          </div>
          {clock && <FlightClock clock={clock} />}
          <a className={css.review} href="#sources">
            {m.reviewState === 'reviewed' && <ShieldCheck size={16} />}
            {REVIEW_LABELS[m.reviewState]}{m.review.reviewedOn && ' · ' + formatDate(m.review.reviewedOn)} →
          </a>
        </div>
        <div className={css.marks}>
          {[media.patch, media.logo].map((item, i) => item.url && <Asset key={i} url={item.url} alt={item.alt || (i ? 'Mission logo' : 'Mission patch')} icon />)}
        </div>
      </header>
      <SectionNav links={sections.map(({ id, label }) => ({ id, label }))} />
      {sections.map(({ id, heading, content }) => <section key={id} id={id} aria-labelledby={id + '-title'} className={css.section}>
        <h2 id={id + '-title'}>{heading}</h2>
        {content}
      </section>)}
      <GuideLinks links={guides} />
      <Link className="btn btn-outline" href="/missions#explorer"><ArrowLeft size={16} /> All missions</Link>
    </article>
  )
}
