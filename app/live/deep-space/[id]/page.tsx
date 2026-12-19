import type { Metadata }      from 'next'
import { notFound }           from 'next/navigation'
import { buildPageMetadata }  from '@/modules/seo/pageMetadata'
import { ogCardPath }         from '@/modules/seo/socialMeta'
import { getDeepSpaceProbes } from '@/modules/deepspace/services/getDeepSpace'
import { ProbeDetailPage }    from '@/modules/deepspace/components/ProbeDetailPage'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const { probes } = getDeepSpaceProbes()
  const probe = probes.find(p => p.id === id)
  if (!probe) return { title: 'Probe Not Found' }
  return buildPageMetadata({
    path:        `/live/deep-space/${probe.id}`,
    // Bare name — the root layout's titleTemplate appends "| Antariksham", so
    // the old title rendered it twice.
    title:       `${probe.name} — Deep Space Tracker`,
    description: `Track ${probe.name} with distances from Earth and the Sun, speed and estimated one-way signal travel time.`,
    fallbackImagePath: ogCardPath({ title: probe.name, eyebrow: 'Deep Space Tracker' }),
  })
}

export default async function ProbePage({ params }: Props) {
  const { id } = await params
  const { probes } = getDeepSpaceProbes()
  const probe = probes.find(p => p.id === id)

  if (!probe) {
    notFound()
    return null  // TypeScript narrowing — notFound() throws but TS doesn't know
  }

  return (
    <ProbeDetailPage
      probe={probe}
      allProbes={probes}
    />
  )
}
