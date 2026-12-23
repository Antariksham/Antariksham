import type { FaqEntry } from '../../seo/jsonLd'

export type Topic =
  | { kind: 'agency' | 'destination'; key: string }
  | { kind: 'compare'; pair: [string, string] }
  | { kind: 'upcoming'; year?: string }

export type GuideCopy = Topic & {
  seoTitle?: string
  seoDescription?: string
  featured?: boolean
  title: string
  intro: string
  focus: string
  explanation: string
  questions: FaqEntry[]
  further: [string, string]
}

export class GuideError extends Error {}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new GuideError('Invalid guide data.')
  return value as Record<string, unknown>
}

function field(value: unknown, label: string, max: number, min = 0) {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max || value.includes('\0')) {
    throw new GuideError(min === 1 ? 'Enter ' + label + ' (up to ' + max + ' characters).'
      : label + ' must be between ' + min + ' and ' + max + ' characters.')
  }
  return value.trim()
}

function key(value: unknown) {
  if (typeof value !== 'string' || value.length > 200 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    throw new GuideError('Select an available subject.')
  }
  return value
}

function topic(data: Record<string, unknown>): Topic {
  const { kind, pair } = data
  if (kind === 'upcoming' && data.year === undefined) return { kind }
  if (kind === 'agency' || kind === 'destination') return { kind, key: key(data.key) }
  if (kind === 'compare' && Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1]) {
    return { kind, pair: [key(pair[0]), key(pair[1])] }
  }
  throw new GuideError('Choose a subject or two different missions.')
}

function safeLink(url: string) {
  if (/[\s\\]/.test(url)) return false
  if (/^\/(?!\/)/.test(url)) return true
  try {
    const target = new URL(url)
    return url.startsWith('https://') && !!target.hostname && !target.username && !target.password
  } catch {
    return false
  }
}

// Construct a fresh object at both boundaries. Never persist arbitrary request
// fields or forward draft-only database columns to a public component.
export function parseGuide(value: unknown, complete = true): GuideCopy {
  const d = record(value)
  const subject = topic(d)
  if (!Array.isArray(d.further) || d.further.length !== 2) throw new GuideError('Invalid reading link.')
  const url = field(d.further[1], 'a reading link', 1024, complete ? 1 : 0)
  if (url && !safeLink(url)) throw new GuideError('Use an HTTPS address or a site path starting with a single slash.')
  if (!Array.isArray(d.questions) || d.questions.length > 12 || (complete && d.questions.length < 2)) {
    throw new GuideError('Include 2 to 12 questions before review.')
  }
  const questions = d.questions.map(item => {
    const q = record(item)
    return {
      question: field(q.question, 'a question', 200, complete ? 1 : 0),
      answer: field(q.answer, 'an answer', 1500, complete ? 1 : 0),
    }
  })
  if (complete && new Set(questions.map(q => q.question.toLowerCase())).size !== questions.length) {
    throw new GuideError('Use a different question for each answer.')
  }
  return {
    ...subject,
    title: field(d.title, 'a title', 150, 1),
    intro: field(d.intro, 'Introduction', 800, complete ? 60 : 0),
    focus: field(d.focus, 'a section heading', 180, complete ? 1 : 0),
    explanation: field(d.explanation, 'Explanation', 4000, complete ? 160 : 0),
    questions,
    further: [field(d.further[0], 'a link label', 150, complete ? 1 : 0), url],
    seoTitle: field(d.seoTitle ?? '', 'Search title', 100),
    seoDescription: field(d.seoDescription ?? '', 'Search description', 240),
    featured: d.featured === true,
  }
}
