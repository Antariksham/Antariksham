import type { MetadataRoute } from 'next'
import { articleListLanguages, sectionHref } from '../../lib/i18n.ts'
import { contentDate } from './contentDate.ts'

export type SitemapSection = 'articles' | 'missions' | 'learn'

export interface SitemapRow {
  slug: string
  updated_at: string | null
  published_at?: string | null
  created_at?: string | null
  translations?: { language_code: string; is_published: boolean; updated_at: string | null }[]
}

function bilingualEntries(
  base: string,
  paths: { en: string; hi: string },
  options: Omit<MetadataRoute.Sitemap[number], 'url'>,
  hindiDate?: string,
): MetadataRoute.Sitemap {
  const en = base + paths.en
  const hi = base + paths.hi
  const alternates = { languages: { en, hi, 'x-default': en } }
  return [
    { ...options, url: en, alternates },
    { ...options, url: hi, alternates, lastModified: hindiDate },
  ]
}

export function articleListEntries(base: string): MetadataRoute.Sitemap {
  return bilingualEntries(base, articleListLanguages, { changeFrequency: 'hourly', priority: 0.9 })
}

export function contentEntries(base: string, section: SitemapSection, rows: SitemapRow[]): MetadataRoute.Sitemap {
  return rows.flatMap(row => {
    if (!row.slug) return []
    const en = sectionHref(section, row.slug, 'en')
    const lastModified = contentDate(row.updated_at, row.published_at, row.created_at)
    const options: Omit<MetadataRoute.Sitemap[number], 'url'> = {
      changeFrequency: section === 'learn' ? 'monthly' : 'weekly',
      priority: section === 'articles' ? 0.8 : 0.6,
      lastModified,
    }
    const hindi = row.translations?.find(t => t.language_code === 'hi' && t.is_published)
    if (!hindi) return [{ url: base + en, ...options }]

    const hi = sectionHref(section, row.slug, 'hi')
    return bilingualEntries(base, { en, hi }, options, contentDate(lastModified, hindi.updated_at))
  })
}
