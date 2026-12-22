import { cache } from 'react'
import { getMissionCatalogue } from './getMissionCatalogue'
import { buildGuides } from './missionGuides'

// Share the same snapshot for metadata, rendered page and related links.
export const getMissionGuides = cache(async () => {
  const catalogue = await getMissionCatalogue()
  if (!catalogue) throw new Error('Mission guides temporarily unavailable')
  return buildGuides(catalogue.entries, new Date().toISOString().slice(0, 10))
})
