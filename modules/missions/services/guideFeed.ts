import type { Guide } from './missionGuides.ts'

export const GUIDE_FEED_PATH = '/missions/feed.xml'
export const GUIDE_FEED_TYPE = 'application/rss+xml'

export function distributable(guide: Guide) {
  return guide.indexable && !(guide.kind === 'upcoming' && guide.year)
}

export function featuredGuides(guides: Guide[]) {
  return guides.filter(g => g.featured && distributable(g)).slice(0, 3)
}

function xml(value: string) {
  const valid = Array.from(value).filter(char => {
    const code = char.codePointAt(0)!
    return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 0xD7FF)
      || (code >= 0xE000 && code <= 0xFFFD) || code >= 0x10000
  })
  return valid.join('')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

// Use publication dates rather than the request time. Draft changes must
// neither reorder the feed nor republish the previous version as a new item.
export function guideFeed(guides: Guide[], site: { name: string; url: string }) {
  const items = guides.filter(distributable)
    .map(g => ({ guide: g, time: Date.parse(g.publishedAt || '') }))
    .filter(item => Number.isFinite(item.time))
    .sort((a, b) => b.time - a.time || a.guide.path.localeCompare(b.guide.path))
    .slice(0, 30)
    .map(({ guide, time }) => {
      const url = xml(site.url + guide.path)
      return '<item><title>' + xml(guide.title) + '</title><link>' + url + '</link>'
        + '<guid isPermaLink="true">' + url + '</guid><pubDate>' + new Date(time).toUTCString()
        + '</pubDate><description>' + xml(guide.intro) + '</description></item>'
    })
  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
    + '<title>' + xml(site.name) + ' mission guides</title><link>' + xml(site.url) + '/missions</link>'
    + '<atom:link href="' + xml(site.url + GUIDE_FEED_PATH) + '" rel="self" type="' + GUIDE_FEED_TYPE + '"/>'
    + '<description>Mission profiles, agency and destination guides, comparisons and launch plans.</description>'
    + '<language>en</language>' + items.join('\n') + '</channel></rss>'
}
