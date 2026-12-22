import type { Mission, MissionCard } from '@/types/mission'
import { DEFAULT_LANGUAGE, type LanguageCode } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'
import { search } from '@/modules/search/services/search'
import { getMissionCatalogue } from './getMissionCatalogue'
import { similarMissions } from './missionDetail'

async function getRelatedMissions(mission: Mission, lang: LanguageCode): Promise<MissionCard[]> {
  const catalogue = await getMissionCatalogue()
  if (!catalogue) return []
  const cards = similarMissions(mission, catalogue.entries.map(e => e.card))
  if (lang === DEFAULT_LANGUAGE || !cards.length) return cards
  const { data } = await supabase.from('mission_translations')
    .select('mission_id, name').in('mission_id', cards.map(c => c.id))
    .eq('language_code', lang).eq('is_published', true)
  const names = new Map(data?.map(r => [r.mission_id, r.name]))
  return cards.map(c => ({ ...c, name: names.get(c.id) || c.name }))
}

export async function missionExtras(mission: Mission, lang: LanguageCode) {
  const [related, articles] = await Promise.all([
    getRelatedMissions(mission, lang).catch(() => []),
    search(mission.name).then(r => r.articles.slice(0, 4)).catch(() => []),
  ])
  return { related, articles }
}
