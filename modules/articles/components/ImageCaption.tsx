import type { FeaturedImageMeta } from '@/types/article'
import { imageCaption } from '../services/imageCaption'

export function ImageCaption({ meta }: { meta?: FeaturedImageMeta | null }) {
  const { caption, attribution } = imageCaption(meta)
  if (!caption && !attribution) return null

  return (
    <figcaption className="article-image-caption">
      {caption}{caption && attribution ? ' — ' : ''}
      {attribution && <span className="credit">{attribution}</span>}
    </figcaption>
  )
}
