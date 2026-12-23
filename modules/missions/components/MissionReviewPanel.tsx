import { BookOpen, ArrowUpRight, CalendarClock } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import type { Mission } from '@/types/mission'
import { REVIEW_LABELS } from '../services/missionReview'

export function MissionReviewPanel({ mission, hi }: { mission: Mission; hi: boolean }) {
  const { review, reviewState: state } = mission
  const date = (day: string) => hi
    ? new Date(day).toLocaleDateString('hi-IN', { timeZone: 'UTC', dateStyle: 'long' })
    : formatDate(day)
  const label = hi
    ? { pending: 'समीक्षा बाकी है', reviewed: 'समीक्षित', due: 'फिर से समीक्षा आवश्यक है' }[state]
    : REVIEW_LABELS[state]
  const color = state === 'due' ? 'var(--gold)' : state === 'reviewed' ? 'var(--green)' : 'var(--text-muted)'
  return (
    <section aria-label={hi ? 'स्रोत और समीक्षा' : 'Sources and review'}
      style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 20px', marginBottom: 32, fontSize: 14, lineHeight: 1.6 }}>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 18px' }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color }}>
          <CalendarClock size={16} aria-hidden />{label}
        </strong>
        {review.reviewedOn && <>
          <span>{hi ? 'पिछली समीक्षा' : 'Last reviewed'} <time dateTime={review.reviewedOn}>{date(review.reviewedOn)}</time></span>
          <span>{hi ? 'अगली समीक्षा' : 'Review due'} <time dateTime={review.nextReviewOn}>{date(review.nextReviewOn)}</time></span>
        </>}
        {state === 'due' && <span>{hi ? 'विवरण बदल सकते हैं।' : 'Details may have changed since the last review.'}</span>}
      </div>
      {review.sources.length ? (
        <details style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>
            <BookOpen style={{ display: 'inline', verticalAlign: 'middle' }} size={16} aria-hidden /> {hi ? 'स्रोत' : 'Sources'} ({review.sources.length})
          </summary>
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            {review.sources.map(s => (
              <li key={s.url} style={{ marginTop: 10, overflowWrap: 'anywhere' }}>
                <a data-mission-action="reference" href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--white)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                  {s.title} <ArrowUpRight size={14} style={{ display: 'inline' }} aria-hidden />
                </a>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {new URL(s.url).hostname}{s.primary && (hi ? ' · प्राथमिक स्रोत' : ' · Primary source')}
                </div>
              </li>
            ))}
          </ol>
        </details>
      ) : <span style={{ color: 'var(--text-muted)' }}>{hi ? 'समीक्षा के स्रोत अभी उपलब्ध नहीं हैं।' : 'No editorial sources listed yet.'}</span>}
    </section>
  )
}
