import type { Mission, MissionCard } from '@/types/mission'
import { DEFAULT_LANGUAGE, type LanguageCode } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'
import { search } from '@/modules/search/services/search'
import { getMissionCatalogue } from './getMissionCatalogue'
import { guideLinks, buildGuides, type GuideLink } from './missionGuides'
import { similarMissions } from './missionDetail'

async function translateRelated(cards: MissionCard[], lang: LanguageCode): Promise<MissionCard[]> {
  if (lang === DEFAULT_LANGUAGE || !cards.length) return cards
  const { data } = await supabase.from('mission_translations')
    .select('mission_id, name').in('mission_id', cards.map(c => c.id))
    .eq('language_code', lang).eq('is_published', true)
  const names = new Map(data?.map(r => [r.mission_id, r.name]))
  return cards.map(c => ({ ...c, name: names.get(c.id) || c.name }))
}

export async function missionExtras(mission: Mission, lang: LanguageCode) {
  const [catalogue, articles] = await Promise.all([
    getMissionCatalogue(),
    search(mission.name).then(r => r.articles.slice(0, 4)).catch(() => []),
  ])
  const cards = catalogue ? similarMissions(mission, catalogue.entries.map(e => e.card)) : []
  const related = await translateRelated(cards, lang).catch(() => cards)
  const guides: GuideLink[] = catalogue ? guideLinks(buildGuides(catalogue.entries, new Date().toISOString().slice(0, 10)), mission.slug) : []
  return { related, articles, guides }
}
