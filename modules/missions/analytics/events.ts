export const sources = {
  search: 'Search', social: 'Social', email: 'Email', feed: 'RSS', referral: 'Other referral',
  direct: 'Direct or unknown', internal: 'On-site',
}
export const actions = {
  view: 'Page views', compare: 'Comparison opens', profile: 'Mission link clicks',
  guide: 'Guide link clicks', reference: 'Source link clicks', feed: 'RSS link clicks',
  share: 'Share menu opens', network: 'Sharing link clicks', native: 'Device shares',
  copy: 'Links copied', download: 'PNG download clicks',
}
type Source = keyof typeof sources
export type Action = keyof typeof actions
export type MissionEvent = { path: string; source: Source; action: Action }

// Reduce the referrer and optional channel tag to a category inside the
// browser. Never send the host, campaign, search terms, or the current URL.
export function channel(referrer: string, origin: string, medium: string | null): Source {
  let host = ''
  try {
    const url = new URL(referrer)
    if (url.origin === origin) return 'internal'
    host = url.hostname
  } catch { /* A suppressed referrer may still have an explicit channel. */ }
  switch (medium?.toLowerCase()) {
    case 'email': return 'email'
    case 'social': return 'social'
    case 'rss': return 'feed'
    case 'organic': return 'search'
  }
  if (!host) return 'direct'
  if (/(^|\.)(google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org|search\.brave\.com)$/.test(host)) return 'search'
  if (/(^|\.)(x\.com|t\.co|twitter\.com|facebook\.com|instagram\.com|linkedin\.com|lnkd\.in|youtube\.com|reddit\.com|whatsapp\.com|t\.me|bsky\.app|threads\.net)$/.test(host)) return 'social'
  return 'referral'
}

export function readEvent(input: unknown): MissionEvent | null {
  if (!input || typeof input !== 'object' || Object.keys(input).length !== 3) return null
  const { path, source, action } = input as Record<string, unknown>
  if (typeof path !== 'string' || path.length > 450 || /[^a-z0-9/-]/.test(path)
    || typeof source !== 'string' || !Object.hasOwn(sources, source)
    || typeof action !== 'string' || !Object.hasOwn(actions, action)) return null
  return { path, source: source as Source, action: action as Action }
}

export function allowCollection(headers: Headers) {
  const size = Number(headers.get('content-length'))
  return headers.get('sec-fetch-site') === 'same-origin' && size > 0 && size <= 1024
    && headers.get('content-type') === 'application/json'
    && headers.get('dnt') !== '1' && headers.get('sec-gpc') !== '1'
    && !/bot|spider|crawler|lighthouse|pagespeed|slurp|preview|facebookexternalhit/i.test(headers.get('user-agent') || '')
}
