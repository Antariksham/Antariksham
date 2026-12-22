import { ArrowUpRight, CalendarDays, ChevronDown, Columns2, Landmark, Orbit } from 'lucide-react'
import type { GuideLink } from '../services/missionGuides'
import type { FaqEntry } from '@/modules/seo/jsonLd'
import css from './Guide.module.css'

const icons = { agency: Landmark, destination: Orbit, compare: Columns2, upcoming: CalendarDays }

export function GuideLinks({ links }: { links: GuideLink[] }) {
  if (!links.length) return null
  return <aside className={css.links} aria-label="Mission guides">
    <h2>Mission guides</h2>
    <div>
      {links.map(({ path, title, kind, featured }) => {
        const Icon = icons[kind]
        return <a href={path} key={path}>
          <Icon size={19} aria-hidden /><span>{featured && <small className={css.featured}>Featured</small>}{title}</span><ArrowUpRight size={16} aria-hidden />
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
