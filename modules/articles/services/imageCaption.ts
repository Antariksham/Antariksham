import type { FeaturedImageMeta } from '../../../types/article'

// Asset credits can describe a photographer or data source. Only an explicit
// copyright field identifies the rights holder.
function attributionKey(text: string) {
  return text.toLowerCase()
    .replace(/^©\s*/, '')
    .replace(/\.?\s+all rights reserved\.?$/, '')
    .replace(/[()/\s]+/g, ' ')
    .trim()
}

export function imageCaption(meta?: FeaturedImageMeta | null) {
  const caption = meta?.caption?.trim() || ''
  const credit = meta?.credit?.trim() || ''
  const holder = meta?.copyright?.trim().replace(/^(?:©\s*)+/, '') || ''
  const copyright = holder ? `© ${holder}` : ''
  const repeatedCredit = credit && (
    (holder && attributionKey(credit) === attributionKey(holder)) ||
    (' ' + caption).endsWith(' ' + credit) || (' ' + caption).endsWith(' ' + credit + '.')
  )
  const attribution = [
    repeatedCredit ? '' : credit,
    copyright && !caption.endsWith(copyright) ? copyright : '',
  ].filter(Boolean).join(' · ')
  return { caption, attribution }
}
