import type { Metadata }      from 'next'
import { buildPageMetadata } from '@/modules/seo/pageMetadata'
import { getDeepSpaceProbes } from '@/modules/deepspace/services/getDeepSpace'
import { DeepSpaceTracker }   from '@/modules/deepspace/components/DeepSpaceTracker'

export const metadata: Metadata = buildPageMetadata({
  path:        '/live/deep-space',
  title:       'Deep Space Tracker',
  description: 'Track seven spacecraft with distances from Earth and the Sun, speeds and estimated one-way signal travel times.',
})

export default function DeepSpacePage() {
  const { probes } = getDeepSpaceProbes()

  return <DeepSpaceTracker initialProbes={probes} />
}
