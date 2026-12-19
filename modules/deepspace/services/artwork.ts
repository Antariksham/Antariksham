import type { GalleryImage } from '@/modules/gallery/services/nasaImages'

export interface Artwork {
  src: string
  alt: string
  source: string
}

export const missionArt: Partial<Record<string, Artwork>> = {
  'voyager-1': {
    src: 'https://assets.science.nasa.gov/dynamicimage/assets/science/missions/voyager/images/1_Voyager_artist_concept.jpg?w=1200&h=675&fit=crop&crop=faces%2Cfocalpoint',
    alt: 'Artist’s concept of the Voyager spacecraft',
    source: 'NASA',
  },
  'voyager-2': {
    src: 'https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia26/pia26353/PIA26353.jpg?w=1920&h=1080&fit=crop&crop=faces%2Cfocalpoint',
    alt: 'Voyager 2 · NASA image PIA26353',
    source: 'NASA',
  },
  'parker-solar-probe': {
    src: 'https://assets.science.nasa.gov/dynamicimage/assets/science/missions/psp/Parker%20Into%20the%20Sun.png?w=1280&h=720&fit=clip&crop=faces%2Cfocalpoint',
    alt: 'Parker Solar Probe approaching the Sun',
    source: 'NASA',
  },
  'europa-clipper': {
    src: 'https://science.nasa.gov/wp-content/uploads/2024/05/europa-clipper-19c754.jpg?resize=1200,800',
    alt: 'Europa Clipper spacecraft',
    source: 'NASA',
  },
  'new-horizons': {
    src: 'https://www.nasa.gov/wp-content/uploads/2023/09/nh-new-horizons-in-space.jpg',
    alt: 'New Horizons in space',
    source: 'NASA',
  },
  'juice': {
    src: 'https://assets.science.nasa.gov/dynamicimage/assets/science/psd/solar/2023/07/JUICE_exploring_Jupiter_1280.jpg?w=1280&h=723&fit=crop&crop=faces%2Cfocalpoint',
    alt: 'JUICE exploring Jupiter',
    source: 'NASA',
  },
  'osiris-rex': {
    src: 'https://science.nasa.gov/wp-content/uploads/2023/07/orexmodel-display.png?resize=1200,675',
    alt: 'Model of the OSIRIS-REx spacecraft',
    source: 'NASA',
  },
  'webb': {
    src: 'https://media.esa.int/legacy/web/images/esa_multimedia/images/2018/03/artist_s_impression_of_the_james_webb_space_telescope/17429370-1-eng-GB/Artist_s_impression_of_the_James_Webb_Space_Telescope_pillars.jpg',
    alt: 'Artist’s impression of the James Webb Space Telescope',
    source: 'ESA',
  },
}

// Lucy has no supplied image. Restrict gallery matches to mission artwork,
// excluding generic launch photos or unrelated results for the name Lucy.
export function lucyArtwork(images: GalleryImage[]): Artwork | undefined {
  const item = images.find(image => /\blucy\b/i.test(image.title)
    && /artist|illustration|concept|rendering/i.test(image.title + ' ' + image.description)
    && /spacecraft|trojan|asteroid/i.test(image.title + ' ' + image.description)
    && image.thumb.startsWith('https://'))
  if (item) return { src: item.thumb, alt: item.title, source: item.credit || 'NASA' }
}
