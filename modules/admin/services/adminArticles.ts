import { publicationFields } from '@/modules/admin/scheduling/scheduling'
import { supabaseAdmin } from '@/lib/supabase'
import { enforceSingleFeatured } from './featuredExclusive'
import { assertSlugAvailable, isUniqueViolation, SlugConflictError } from './adminErrors'
import type { Article, ArticleStatus, ArticleType, ArticleCategory, FeaturedImageMeta } from '@/types/article'
import type { SortKey, SortDir } from '@/modules/admin/search/articleSearch'

// Detects "column articles.featured_image_meta does not exist" so the editor
// keeps working before this migration has been applied.
function isMissingFeaturedMetaColumn(error: any): boolean {
  const msg = (error?.message || '').toLowerCase()
  return msg.includes('featured_image_meta') && (msg.includes('does not exist') || msg.includes('column') || error?.code === '42703')
}

// Same graceful degradation for the scheduling columns (Feature 4) before that
// migration has been applied.
function isMissingSchedulingColumn(error: any): boolean {
  const msg = (error?.message || '').toLowerCase()
  return (msg.includes('scheduled_at') || msg.includes('expire_at')) &&
    (msg.includes('does not exist') || msg.includes('column') || error?.code === '42703')
}
// Older schemas may lack optional columns. Never turn a request to schedule
// or expire an article into a successful write with its dates stripped.
async function writeArticle<T extends { error: unknown }>(
  row: Record<string, unknown>, write: (fields: Record<string, unknown>) => PromiseLike<T>,
): Promise<T> {
  const fields = { ...row }
  let result = await write(fields)
  while (result.error) {
    if (isMissingFeaturedMetaColumn(result.error) && 'featured_image_meta' in fields) {
      delete fields.featured_image_meta
    } else if (isMissingSchedulingColumn(result.error) && 'scheduled_at' in fields
      && !fields.scheduled_at && !fields.expire_at) {
      delete fields.scheduled_at
      delete fields.expire_at
    } else break
    result = await write(fields)
  }
  return result
}

// ── List / search ─────────────────────────────────────────────

export interface AdminArticleRow {
  id:          string
  title:       string
  slug:        string
  status:      ArticleStatus
  articleType: ArticleType
  featured:    boolean
  views:       number
  readingTime: number
  publishedAt: string | null
  updatedAt:   string
  categories:  string[]
  tags:        string[]
  authorName:  string | null
}

/**
 * Server-side query for the admin Articles browser (Phase 2, Feature 8 — scaled).
 * ─────────────────────────────────────────────────────────────────
 * Every filter, the sort, AND pagination run in the database, so the browser
 * only ever transfers one page (≤ MAX_PER_PAGE rows) regardless of how many
 * millions of articles exist — Supabase's per-request row ceiling is never in
 * play. Category / tag / author are single-value filters (clean, join-safe,
 * exact counts); text search matches title + slug.
 */
export interface AdminArticleQuery {
  page?:       number
  perPage?:    number
  status?:     ArticleStatus | 'all'
  type?:       ArticleType | 'all'
  search?:     string
  categoryId?: string | null
  tagId?:      string | null
  authorId?:   string | null
  featuredOnly?: boolean
  viewsMin?:   number | null
  viewsMax?:   number | null
  readingMin?: number | null
  readingMax?: number | null
  dateFrom?:   string | null   // YYYY-MM-DD (inclusive, against published_at)
  dateTo?:     string | null
  sort?:       SortKey
  sortDir?:    SortDir
}

// Hard ceiling on rows per request — the browser can never ask for more, so a
// pathological ?perPage=1000000 can't try to pull the whole table.
export const MAX_PER_PAGE = 100
const DEFAULT_PER_PAGE = 25

const SORT_COLUMN: Record<SortKey, string> = {
  updated: 'updated_at', published: 'published_at', title: 'title', views: 'views', reading: 'reading_time',
}

// Strip characters that would break a PostgREST `or=()` filter expression.
const sanitize = (s: string) => s.replace(/[,()*%]/g, ' ').trim()

export async function getAdminArticles(q: AdminArticleQuery = {}): Promise<{ rows: AdminArticleRow[]; total: number; totalPages: number; page: number; perPage: number }> {
  const db      = supabaseAdmin()
  const perPage = Math.min(Math.max(1, Math.floor(q.perPage ?? DEFAULT_PER_PAGE)), MAX_PER_PAGE)
  const page    = Math.max(1, Math.floor(q.page ?? 1))
  const from    = (page - 1) * perPage
  const to      = from + perPage - 1

  const catActive = !!q.categoryId
  const tagActive = !!q.tagId

  // `!inner` on a junction turns a category/tag filter into a join constraint
  // (article must have that relation) instead of loading every relation.
  const select =
    `id, title, slug, status, article_type, featured, views, reading_time, published_at, updated_at,
     authors ( name ),
     article_categories${catActive ? '!inner' : ''} ( category_id, categories ( name ) ),
     article_tags${tagActive ? '!inner' : ''} ( tag_id, tags ( name ) )`

  const sortKey = q.sort && SORT_COLUMN[q.sort] ? q.sort : 'updated'
  const ascending = q.sortDir === 'asc'

  let query = db
    .from('articles')
    .select(select, { count: 'exact' })
    .order(SORT_COLUMN[sortKey], { ascending, nullsFirst: false })
    .range(from, to)

  if (q.status && q.status !== 'all') query = query.eq('status', q.status)
  if (q.type && q.type !== 'all')     query = query.eq('article_type', q.type)
  if (q.authorId)                     query = query.eq('author_id', q.authorId)
  if (q.featuredOnly)                 query = query.eq('featured', true)
  if (catActive)                      query = query.eq('article_categories.category_id', q.categoryId)
  if (tagActive)                      query = query.eq('article_tags.tag_id', q.tagId)

  const search = q.search ? sanitize(q.search) : ''
  if (search) query = query.or(`title.ilike.*${search}*,slug.ilike.*${search}*`)

  if (q.viewsMin   != null) query = query.gte('views', q.viewsMin)
  if (q.viewsMax   != null) query = query.lte('views', q.viewsMax)
  if (q.readingMin != null) query = query.gte('reading_time', q.readingMin)
  if (q.readingMax != null) query = query.lte('reading_time', q.readingMax)
  if (q.dateFrom)  query = query.gte('published_at', q.dateFrom)
  if (q.dateTo)    query = query.lte('published_at', `${q.dateTo}T23:59:59.999Z`)

  const { data, error, count } = await query

  if (error) {
    console.error('getAdminArticles error:', error)
    return { rows: [], total: 0, totalPages: 0, page, perPage }
  }

  const rows: AdminArticleRow[] = (data || []).map((r: any) => ({
    id:          r.id,
    title:       r.title,
    slug:        r.slug,
    status:      r.status,
    articleType: r.article_type,
    featured:    r.featured || false,
    views:       r.views || 0,
    readingTime: r.reading_time || 0,
    publishedAt: r.published_at || null,
    updatedAt:   r.updated_at,
    categories:  (r.article_categories || []).map((ac: any) => ac.categories?.name).filter(Boolean),
    tags:        (r.article_tags || []).map((at: any) => at.tags?.name).filter(Boolean),
    authorName:  r.authors?.name || null,
  }))

  return {
    rows,
    total:      count || 0,
    totalPages: Math.max(1, Math.ceil((count || 0) / perPage)),
    page,
    perPage,
  }
}

// ── Single article for editing ────────────────────────────────

export interface AdminArticleFull {
  id:            string
  title:         string
  slug:          string
  excerpt:       string
  content:       string
  featuredImage: string | null
  featuredImageMeta: FeaturedImageMeta | null
  authorId:      string | null
  status:        ArticleStatus
  articleType:   ArticleType
  featured:      boolean
  publishedAt:   string | null
  scheduledAt:   string | null
  expireAt:      string | null
  readingTime:   number
  views:         number
  categoryIds:   string[]
  tagIds:        string[]
}

export async function getAdminArticleById(id: string): Promise<AdminArticleFull | null> {
  const db = supabaseAdmin()

  const baseCols = `
      id, title, slug, excerpt, content, featured_image,
      author_id, status, article_type, featured,
      published_at, reading_time, views,
      article_categories ( category_id ),
      article_tags ( tag_id )`

  let { data, error }: { data: any; error: any } = await db
    .from('articles')
    .select(`${baseCols}, featured_image_meta, scheduled_at, expire_at`)
    .eq('id', id)
    .single()

  // Drop optional columns progressively if their migrations aren't applied yet.
  if (error && isMissingSchedulingColumn(error)) {
    ({ data, error } = await db.from('articles').select(`${baseCols}, featured_image_meta`).eq('id', id).single())
  }
  if (error && isMissingFeaturedMetaColumn(error)) {
    ({ data, error } = await db.from('articles').select(`${baseCols}, scheduled_at, expire_at`).eq('id', id).single())
    if (error && isMissingSchedulingColumn(error)) {
      ({ data, error } = await db.from('articles').select(baseCols).eq('id', id).single())
    }
  }

  if (error || !data) return null

  return {
    id:            data.id,
    title:         data.title,
    slug:          data.slug,
    excerpt:       data.excerpt || '',
    content:       data.content || '',
    featuredImage: data.featured_image || null,
    featuredImageMeta: (data.featured_image_meta as FeaturedImageMeta) || null,
    authorId:      data.author_id || null,
    status:        data.status,
    articleType:   data.article_type,
    featured:      data.featured || false,
    publishedAt:   data.published_at || null,
    scheduledAt:   data.scheduled_at || null,
    expireAt:      data.expire_at || null,
    readingTime:   data.reading_time || 5,
    views:         data.views || 0,
    categoryIds:   (data.article_categories as any[] || []).map((ac) => ac.category_id),
    tagIds:        (data.article_tags as any[] || []).map((at) => at.tag_id),
  }
}

// ── Create ────────────────────────────────────────────────────

export interface ArticlePayload {
  title:         string
  slug:          string
  excerpt:       string
  content:       string
  featuredImage: string | null
  featuredImageMeta?: FeaturedImageMeta | null
  authorId:      string | null
  status:        ArticleStatus
  articleType:   ArticleType
  featured:      boolean
  readingTime:   number
  categoryIds:   string[]
  tagIds:        string[]
  scheduledAt?:  string | null   // ISO — when status is 'scheduled'
  expireAt?:     string | null   // ISO — auto-archive at this time
  autosave?:     boolean
  republish?:    boolean         // re-stamp published_at to now even if already published
}

export async function createAdminArticle(payload: ArticlePayload): Promise<{ id: string } | null> {
  const db = supabaseAdmin()

  await assertSlugAvailable(db, 'articles', payload.slug)

  const row: Record<string, any> = {
    title:          payload.title,
    slug:           payload.slug,
    excerpt:        payload.excerpt,
    content:        payload.content,
    featured_image: payload.featuredImage || null,
    featured_image_meta: payload.featuredImageMeta || null,
    author_id:      payload.authorId || null,
    article_type:   payload.articleType,
    featured:       payload.featured,
    reading_time:   payload.readingTime,
    ...publicationFields(payload, null),
    views:          0,
  }

  const { data, error } = await writeArticle(row, fields =>
    db.from('articles').insert(fields).select('id').single()
  )

  if (error || !data) {
    if (isUniqueViolation(error)) throw new SlugConflictError()
    console.error('createAdminArticle error:', error)
    return null
  }

  await enforceSingleFeatured(db, 'articles', data.id, payload.featured)
  await syncRelations(db, data.id, payload.categoryIds, payload.tagIds)
  return { id: data.id }
}

// ── Update ────────────────────────────────────────────────────

export async function updateAdminArticle(
  id: string,
  payload: ArticlePayload,
  existingPublishedAt: string | null
): Promise<boolean> {
  const db = supabaseAdmin()

  await assertSlugAvailable(db, 'articles', payload.slug, id)

  const row: Record<string, any> = {
    updated_at:     new Date().toISOString(),
    title:          payload.title,
    slug:           payload.slug,
    excerpt:        payload.excerpt,
    content:        payload.content,
    featured_image: payload.featuredImage || null,
    featured_image_meta: payload.featuredImageMeta || null,
    author_id:      payload.authorId || null,
    article_type:   payload.articleType,
    featured:       payload.featured,
    reading_time:   payload.readingTime,
    ...publicationFields(payload, existingPublishedAt),
  }

  const { data, error } = await writeArticle(row, fields => {
    let query = db.from('articles').update(fields).eq('id', id)
    // A concurrent editor or cron job can change status after the API read.
    if (payload.autosave) query = query.eq('status', payload.status)
    return query.select('id').single()
  })

  if (error) {
    if (isUniqueViolation(error)) throw new SlugConflictError()
    console.error('updateAdminArticle error:', error)
    return false
  }

  if (!data) return false
  await enforceSingleFeatured(db, 'articles', id, payload.featured)
  await syncRelations(db, id, payload.categoryIds, payload.tagIds)
  return true
}

// ── Delete ────────────────────────────────────────────────────

export async function deleteAdminArticle(id: string): Promise<boolean> {
  const db = supabaseAdmin()
  const { error } = await db.from('articles').delete().eq('id', id)
  if (error) {
    console.error('deleteAdminArticle error:', error)
    return false
  }
  return true
}

// ── Bulk actions (Feature 8) ──────────────────────────────────
// Efficient set-based operations over many selected articles. Each runs a
// single `.in('id', ids)` query rather than N round-trips.

export async function bulkUpdateStatus(ids: string[], status: ArticleStatus): Promise<boolean> {
  if (ids.length === 0) return true
  const db = supabaseAdmin()
  if (status === 'scheduled') return false
  const changes = { status, scheduled_at: null }
  const { error } = await writeArticle(changes, fields => {
    const query = db.from('articles').update(fields).in('id', ids)
    return status === 'published' ? query.not('published_at', 'is', null) : query
  })
  if (error) { console.error('bulkUpdateStatus error:', error); return false }
  if (status === 'published') {
    // Stamp first publication in the same write that makes those rows public.
    const first = await writeArticle({ ...changes, published_at: new Date().toISOString() }, fields =>
      db.from('articles').update(fields).in('id', ids).is('published_at', null)
    )
    if (first.error) { console.error('bulk publish error:', first.error); return false }
  }
  return true
}

export async function bulkDeleteArticles(ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true
  const db = supabaseAdmin()
  const { error } = await db.from('articles').delete().in('id', ids)
  if (error) { console.error('bulkDeleteArticles error:', error); return false }
  return true
}

export async function bulkAssignAuthor(ids: string[], authorId: string): Promise<boolean> {
  if (ids.length === 0) return true
  const db = supabaseAdmin()
  const { error } = await db.from('articles').update({ author_id: authorId || null }).in('id', ids)
  if (error) { console.error('bulkAssignAuthor error:', error); return false }
  return true
}

/** Append a category to every selected article (existing links are kept). */
export async function bulkAddCategory(ids: string[], categoryId: string): Promise<boolean> {
  if (ids.length === 0 || !categoryId) return true
  const db = supabaseAdmin()
  const rows = ids.map(id => ({ article_id: id, category_id: categoryId }))
  const { error } = await db.from('article_categories').upsert(rows, { onConflict: 'article_id,category_id', ignoreDuplicates: true })
  if (error) { console.error('bulkAddCategory error:', error); return false }
  return true
}

/** Append a tag to every selected article (existing links are kept). */
export async function bulkAddTag(ids: string[], tagId: string): Promise<boolean> {
  if (ids.length === 0 || !tagId) return true
  const db = supabaseAdmin()
  const rows = ids.map(id => ({ article_id: id, tag_id: tagId }))
  const { error } = await db.from('article_tags').upsert(rows, { onConflict: 'article_id,tag_id', ignoreDuplicates: true })
  if (error) { console.error('bulkAddTag error:', error); return false }
  return true
}

// ── Scheduled publishing / expiry (Feature 4) ─────────────────
// Run by /api/cron/publish (Vercel Cron). Promotes scheduled articles whose
// time has arrived and archives published ones past their expiry. No-ops
// gracefully until the scheduling migration is applied.
export async function runScheduledPublishing(
  nowIso: string = new Date().toISOString(),
): Promise<{ published: number; expired: number }> {
  const db = supabaseAdmin()
  let published = 0
  let expired = 0

  const pub = await db
    .from('articles')
    .update({ status: 'published', published_at: nowIso, scheduled_at: null })
    .eq('status', 'scheduled')
    .lte('scheduled_at', nowIso)
    .select('id')
  if (pub.error) {
    if (isMissingSchedulingColumn(pub.error)) return { published: 0, expired: 0 }
    console.error('runScheduledPublishing/publish:', pub.error)
  } else {
    published = pub.data?.length || 0
  }

  const exp = await db
    .from('articles')
    .update({ status: 'archived' })
    .eq('status', 'published')
    .lte('expire_at', nowIso)
    .select('id')
  if (exp.error) {
    if (isMissingSchedulingColumn(exp.error)) return { published, expired: 0 }
    console.error('runScheduledPublishing/expire:', exp.error)
  } else {
    expired = exp.data?.length || 0
  }

  return { published, expired }
}

// ── Categories & Tags (for the form dropdowns) ────────────────

export interface CategoryOption { id: string; name: string; slug: string; color?: string | null }
export interface TagOption      { id: string; name: string; slug: string }
export interface AuthorOption   { id: string; name: string }

export async function getFormOptions(): Promise<{
  categories: CategoryOption[]
  tags:       TagOption[]
  authors:    AuthorOption[]
}> {
  const db = supabaseAdmin()

  // Reference tables are small, but cap them so a runaway tag list can never
  // exceed Supabase's per-request row ceiling.
  const [catRes, tagRes, authRes] = await Promise.all([
    db.from('categories').select('id, name, slug, color').order('name').limit(500),
    db.from('tags').select('id, name, slug').order('name').limit(1000),
    db.from('authors').select('id, name').order('name').limit(500),
  ])

  return {
    categories: catRes.data || [],
    tags:       tagRes.data || [],
    authors:    authRes.data || [],
  }
}

// ── Internal helper ───────────────────────────────────────────

async function syncRelations(
  db: ReturnType<typeof supabaseAdmin>,
  articleId: string,
  categoryIds: string[],
  tagIds: string[]
) {
  // Replace categories
  await db.from('article_categories').delete().eq('article_id', articleId)
  if (categoryIds.length > 0) {
    await db.from('article_categories').insert(
      categoryIds.map(cid => ({ article_id: articleId, category_id: cid }))
    )
  }

  // Replace tags
  await db.from('article_tags').delete().eq('article_id', articleId)
  if (tagIds.length > 0) {
    await db.from('article_tags').insert(
      tagIds.map(tid => ({ article_id: articleId, tag_id: tid }))
    )
  }
}
