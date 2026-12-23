import { collectionEnabled } from '@/modules/missions/analytics/collection'
import { supabaseAdmin } from '@/lib/supabase'
import { allowCollection, readEvent } from '@/modules/missions/analytics/events'
import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { getMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { getMissionBySlug } from '@/modules/missions/services/getMissions'
import { shareSubject } from '@/modules/missions/services/missionShare'

// Store only known public paths. The directory covers all interactive filters
// and comparisons. Published comparison guides have their own canonical path.
async function isPublic(path: string) {
  if (path === '/missions') return true
  const subject = shareSubject(path)
  if (subject?.kind === 'guide') return (await getMissionGuides()).some(g => g.path === path)
  if (subject?.kind !== 'mission') return false
  const found = (await getMissionCatalogue())?.entries.some(e => e.card.slug === subject.slug)
  return found && (!subject.hindi || (await getMissionBySlug(subject.slug, 'hi'))?.language === 'hi')
}

export async function POST(request: Request) {
  // A rejection, opt-out, or unavailable store must never affect navigation
  // or reveal the existence of an unpublished path.
  const done = new Response(null, { status: 204 })
  if (!collectionEnabled() || !allowCollection(request.headers)) return done
  try {
    const event = readEvent(await request.json())
    if (!event || !await isPublic(event.path)) return done
    const { error } = await supabaseAdmin().from('mission_events').insert({
      ...event, id: crypto.randomUUID(), created_at: new Date().toISOString(),
    })
    if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
      console.warn('Mission analytics write unavailable')
    }
  } catch { /* Invalid input or temporarily unavailable public content. */ }
  return done
}
