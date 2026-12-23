import { ImageResponse } from 'next/og'
import { MissionArtwork, STORY_SIZE } from '@/modules/missions/components/MissionArtwork'
import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { getMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { getMissionBySlug } from '@/modules/missions/services/getMissions'
import { guidePrintCopy, missionPrintCopy, resolveComparison, shareSubject } from '@/modules/missions/services/missionShare'
import { OG_CARD_SIZE } from '@/modules/seo/ogCard'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function resolveCopy(path: string) {
  const subject = shareSubject(path)
  if (!subject) return null
  if (subject.kind === 'guide') {
    const page = (await getMissionGuides()).find(g => g.path === path)
    return page ? guidePrintCopy(page) : null
  }
  const catalogue = await getMissionCatalogue()
  if (!catalogue) throw new Error('Catalogue unavailable')
  if (subject.kind === 'comparison') return resolveComparison(subject.slugs, catalogue.entries)
  const item = catalogue.entries.find(e => e.card.slug === subject.slug)
  if (!item) return null
  if (subject.hindi && (await getMissionBySlug(subject.slug, 'hi'))?.language !== 'hi') return null
  return missionPrintCopy(item.card, path)
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const format = params.get('format') || 'landscape'
  if (format !== 'landscape' && format !== 'story') return new Response(null, { status: 400 })
  try {
    const copy = await resolveCopy(params.get('path') || '')
    if (!copy) return new Response(null, { status: 404 })
    const story = format === 'story'
    return new ImageResponse(<MissionArtwork copy={copy} story={story} />, {
      ...(story ? STORY_SIZE : OG_CARD_SIZE),
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=120', 'X-Robots-Tag': 'noindex' },
    })
  } catch {
    return new Response(null, { status: 503, headers: { 'Retry-After': '60' } })
  }
}
