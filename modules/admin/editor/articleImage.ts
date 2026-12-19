import { escapeHtml } from '../../articles/blocks/blockUtils.ts'
import { imageCaption } from '../../articles/services/imageCaption.ts'
import { imageSizeAttrs, type ImageSize } from './imageDimensions.ts'
import type { FeaturedImageMeta } from '../../../types/article'

export type ArticleImage = Pick<FeaturedImageMeta, 'alt' | 'caption' | 'credit' | 'copyright'> & { src: string }

// Rich and HTML editing both store a plain, editable, sanitizer-safe figure.
export function articleImageHtml(image: ArticleImage, size: ImageSize | null) {
  const { caption, attribution } = imageCaption(image)
  const credit = attribution ? `<span class="credit">${escapeHtml(attribution)}</span>` : ''
  const text = [escapeHtml(caption), credit].filter(Boolean).join(' — ')
  const img = `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt || '')}" loading="lazy" decoding="async"${imageSizeAttrs(size)}>`
  return `<figure>${img}${text ? `<figcaption>${text}</figcaption>` : ''}</figure>`
}
