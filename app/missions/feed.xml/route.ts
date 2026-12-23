import { siteConfig } from '@/config/site'
import { getMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { guideFeed, GUIDE_FEED_TYPE } from '@/modules/missions/services/guideFeed'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const guides = await getMissionGuides()
    return new Response(guideFeed(guides, siteConfig), {
      headers: {
        'Content-Type': GUIDE_FEED_TYPE + '; charset=utf-8',
        'Cache-Control': 'public, max-age=60, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response(null, { status: 503, headers: { 'Retry-After': '120' } })
  }
}
