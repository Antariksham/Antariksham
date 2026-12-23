import { ArrowUpRight, CalendarDays, ChevronDown, Columns2, Landmark, Orbit, Rss } from 'lucide-react'
import { GUIDE_FEED_PATH, GUIDE_FEED_TYPE } from '../services/guideFeed'
import type { GuideLink } from '../services/missionGuides'
import type { FaqEntry } from '@/modules/seo/jsonLd'
import css from './Guide.module.css'

const icons = { agency: Landmark, destination: Orbit, compare: Columns2, upcoming: CalendarDays }

export function GuideLinks({ links, feed, home }: { links: GuideLink[]; feed?: boolean; home?: boolean }) {
  if (!links.length) return null
  const heading = home ? 'Featured mission guides' : 'Mission guides'
  return <aside className={css.links} aria-label={heading}>
    <header>
      <h2>{heading}</h2>
      {feed && <a className={css.feed} data-mission-action="feed" href={GUIDE_FEED_PATH} type={GUIDE_FEED_TYPE}>
        <Rss size={16} aria-hidden /> Guide RSS feed
      </a>}
    </header>
    <div>
      {links.map(({ path, title, kind, featured }) => {
        const Icon = icons[kind]
        return <a data-mission-action="guide" href={path} key={path}>
          <Icon size={19} aria-hidden /><span>{featured && !home && <small className={css.featured}>Featured</small>}{title}</span><ArrowUpRight size={16} aria-hidden />
        </a>
      })}
    </div>
  </aside>
}

export function Questions({ questions }: { questions: FaqEntry[] }) {
  return <div className={css.faq}>
    {/* Native summaries can be opened before hydration. Preserve that user choice. */}
    {questions.map(q => <details key={q.question} suppressHydrationWarning>
      <summary>{q.question}<ChevronDown size={18} aria-hidden /></summary>
      <p>{q.answer}</p>
    </details>)}
  </div>
}
