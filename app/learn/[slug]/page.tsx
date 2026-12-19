import type { Metadata }                from 'next'
import { notFound }                     from 'next/navigation'
import { getKnowledgeArticleBySlug }    from '@/modules/learn/services/getKnowledgeArticles'
import { buildKnowledgeMetadata }       from '@/modules/learn/services/knowledgeMetadata'
import { LearnArticlePage }             from '@/modules/learn/components/LearnArticlePage'
import 'katex/dist/katex.min.css' // math is server-rendered; only the CSS ships

const LANG = 'en' as const

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getKnowledgeArticleBySlug((await params).slug, LANG)
  if (!article) return { title: 'Not Found' }
  return buildKnowledgeMetadata(article, LANG)
}

export default async function LearnArticleRoute({ params }: Props) {
  const article = await getKnowledgeArticleBySlug((await params).slug, LANG)
  if (!article) notFound()

  return <LearnArticlePage article={article} lang={LANG} />
}
