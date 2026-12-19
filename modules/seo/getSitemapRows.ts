import { supabase } from '@/lib/supabase'
import type { SitemapRow, SitemapSection } from './sitemap'

const sources = {
  articles: { table: 'articles', translation: 'article_translations', date: 'published_at' },
  missions: { table: 'missions', translation: 'mission_translations', date: 'created_at' },
  learn: { table: 'knowledge_articles', translation: 'knowledge_translations', date: 'created_at' },
}

// A left join keeps English pages even when there is no published translation.
// Retry without the relation on installations missing a translation table.
export async function getSitemapRows(section: SitemapSection): Promise<SitemapRow[]> {
  const { table, translation, date } = sources[section]
  const fields = `slug,updated_at,${date}`
  const pageSize = 500
  const rows: SitemapRow[] = []
  let withTranslations = true

  function page(offset: number) {
    const select = withTranslations
      ? `${fields},translations:${translation}(language_code,is_published,updated_at)`
      : fields
    let query = supabase.from(table).select(select)
    if (section === 'articles') query = query.eq('status', 'published')
    if (withTranslations) {
      query = query.eq('translations.language_code', 'hi').eq('translations.is_published', true)
    }
    return query.order('slug').range(offset, offset + pageSize - 1).returns<SitemapRow[]>()
  }

  while (true) {
    let result = await page(rows.length)
    if (result.error && withTranslations) {
      withTranslations = false
      result = await page(rows.length)
    }
    if (result.error) {
      console.error('Sitemap query failed', section, result.error.message)
      return rows
    }
    rows.push(...result.data)
    if (result.data.length < pageSize) return rows
  }
}
