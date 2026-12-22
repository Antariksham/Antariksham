import type { Metadata } from 'next'
import { localizedAlternates, type LanguageCode } from '@/lib/i18n'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'
import { ogCardPath } from '@/modules/seo/socialMeta'
import type { Mission } from '@/types/mission'

// hreflang/canonical-aware metadata for a mission. A language URL serving
// English fallback is canonical → EN + noindex.
export function buildMissionMetadata(mission: Mission, lang: LanguageCode): Metadata {
  const { isFallback, canonical, languages } = localizedAlternates(
    'missions', mission.slug, mission.availableLanguages, mission.language, lang,
  )
  // Rich identity fields are English-only. Preserve the translated description on Hindi pages.
  const agency = mission.agency?.shortName
  const subtitle = [agency, 'mission status and launch details'].filter(Boolean).join(' ')
  const expanded = mission.name + ' — ' + subtitle
  const title = mission.language === 'en' && expanded.length <= 70 ? expanded : mission.name
  const description = mission.language === 'hi' ? mission.description
    : mission.identity?.summary?.trim() || mission.identity?.objective?.trim() || mission.description

  return buildPageMetadata({
    path:        canonical,
    canonical,
    languages,
    noindex:     isFallback,
    title,
    description,
    // As with articles: the hero image when the mission has one, otherwise a
    // generated card. `images: []` used to leave these shares with no card.
    image:       mission.featuredImage,
    imageAlt:    mission.media?.hero.alt || mission.name,
    fallbackImagePath: ogCardPath({ title: mission.name, eyebrow: agency || 'Mission', footer: mission.destination }),
    locale:      lang === 'hi' ? 'hi_IN' : 'en_US',
  })
}
