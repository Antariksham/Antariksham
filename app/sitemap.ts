import type { MetadataRoute } from 'next'
import { siteConfig } from '@/config/site'
import { articleListEntries, contentEntries } from '@/modules/seo/sitemap'
import { getMissionGuides } from '@/modules/missions/services/getMissionGuides'
import { getSitemapRows } from '@/modules/seo/getSitemapRows'
import { getAllAuthorSlugs }    from '@/modules/authors/services/getAuthors'
import { TOPICS }               from '@/modules/explore/services/topics'

// Rebuilt hourly. Content pages are listed dynamically from the database; if a
// query fails at build/runtime it degrades to the static routes rather than
// erroring the whole sitemap.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url.replace(/\/$/, '')

  const STATIC: { path: string; priority: number; freq: MetadataRoute.Sitemap[number]['changeFrequency'] }[] = [
    { path: '',                  priority: 1.0, freq: 'daily'   },
    { path: '/missions',         priority: 0.8, freq: 'daily'   },
    { path: '/learn',            priority: 0.8, freq: 'weekly'  },
    { path: '/live',             priority: 0.7, freq: 'always'  },
    { path: '/explore',          priority: 0.7, freq: 'weekly'  },
    { path: '/explore/solar-system', priority: 0.6, freq: 'weekly' },
    { path: '/explore/sky-tonight',  priority: 0.6, freq: 'daily'  },
    { path: '/explore/topics',       priority: 0.7, freq: 'weekly' },
    ...TOPICS.map(t => ({ path: `/explore/topics/${t.slug}`, priority: 0.6, freq: 'weekly' as const })),
    { path: '/gallery',              priority: 0.7, freq: 'weekly' },
    { path: '/gallery/apod',         priority: 0.6, freq: 'daily'  },
    { path: '/lunar-sim',        priority: 0.6, freq: 'monthly' },
    { path: '/about',            priority: 0.5, freq: 'monthly' },
    { path: '/contact',          priority: 0.4, freq: 'yearly'  },
    { path: '/sources',          priority: 0.4, freq: 'monthly' },
    { path: '/editorial-policy', priority: 0.3, freq: 'yearly'  },
    { path: '/privacy',          priority: 0.3, freq: 'yearly'  },
    { path: '/terms',            priority: 0.3, freq: 'yearly'  },
  ]

  const [articles, missions, learn, authorSlugs, guides] = await Promise.all([
    getSitemapRows('articles').catch(() => []),
    getSitemapRows('missions').catch(() => []),
    getSitemapRows('learn').catch(() => []),
    getAllAuthorSlugs().catch(() => []),
    getMissionGuides().catch(() => []),
  ])

  // Static pages and author profiles have no reliable edit timestamp.
  const staticRoutes: MetadataRoute.Sitemap = STATIC.map(s => ({
    url: base + s.path, changeFrequency: s.freq, priority: s.priority,
  }))

  return [
    ...staticRoutes,
    ...guides.filter(g => g.indexable).map(g => ({ url: base + g.path, changeFrequency: 'daily' as const })),
    ...articleListEntries(base),
    ...contentEntries(base, 'articles', articles),
    ...contentEntries(base, 'missions', missions),
    ...contentEntries(base, 'learn', learn),
    ...authorSlugs.map(slug => ({ url: `${base}/authors/${slug}`, changeFrequency: 'weekly' as const, priority: 0.4 })),
  ]
}
