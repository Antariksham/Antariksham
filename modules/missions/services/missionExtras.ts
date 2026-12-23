import { unstable_cache } from 'next/cache'
import type { Mission, MissionCard } from '@/types/mission'
import { DEFAULT_LANGUAGE, type LanguageCode } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'
import { search } from '@/modules/search/services/search'
import { getMissionCatalogue } from './getMissionCatalogue'
import { optionalMissionGuides } from './getMissionGuides'
import { guideLinks } from './missionGuides'
import { similarMissions } from './missionDetail'

// Keys come only from the public catalogue, never a visitor's search terms.
const relatedStories = unstable_cache(async (name: string) => {
  return (await search(name)).articles.slice(0, 4)
}, ['mission-stories-v1'], { revalidate: 120, tags: ['mission-stories'] })

const relatedNames = unstable_cache(async (ids: string[], lang: LanguageCode) => {
  const { data, error } = await supabase.from('mission_translations')
    .select('mission_id, name').in('mission_id', ids)
    .eq('language_code', lang).eq('is_published', true)
  if (error) throw new Error('Related translations unavailable')
  return data
}, ['related-mission-names-v1'], { revalidate: 120, tags: ['mission-catalogue'] })

async function translateRelated(cards: MissionCard[], lang: LanguageCode): Promise<MissionCard[]> {
  if (lang === DEFAULT_LANGUAGE || !cards.length) return cards
  const data = await relatedNames(cards.map(c => c.id), lang)
  const names = new Map(data?.map(r => [r.mission_id, r.name]))
  return cards.map(c => ({ ...c, name: names.get(c.id) || c.name }))
}

export async function missionExtras(mission: Mission, lang: LanguageCode) {
  const [catalogue, published, articles] = await Promise.all([
    getMissionCatalogue(),
    optionalMissionGuides(),
    relatedStories(mission.name).catch(() => []),
  ])
  const cards = catalogue ? similarMissions(mission, catalogue.entries.map(e => e.card)) : []
  const related = await translateRelated(cards, lang).catch(() => cards)
  const guides = guideLinks(published, mission.slug)
  return { related, articles, guides }
}
