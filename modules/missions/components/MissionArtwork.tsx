/* eslint-disable @next/next/no-img-element -- Satori renders inline SVG data, not browser images. */
import { encode } from 'uqr'
import { siteConfig } from '@/config/site'
import { COLOR, MARK_INK, OG_CARD_SIZE } from '@/modules/seo/ogCard'
import { printText, type PrintCopy } from '../services/missionShare'

export const STORY_SIZE = { width: 1080, height: 1920 }

function svg(width: number, height: number, content: string) {
  const xml = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '">' + content + '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(xml)
}

// Decorative illustration. No agency logos, external photos, or implied tracking.
function sky(story: boolean) {
  const { width, height } = story ? STORY_SIZE : OG_CARD_SIZE
  const { accent, ink, lift, ground } = COLOR
  const stars = Array.from({ length: story ? 320 : 165 }, (_, i) => {
    const x = Math.floor((Math.sin(i * 127) + 1) * width / 2)
    const y = Math.floor((Math.cos(i * 53) + 1) * height / 2)
    return `<circle cx="${x}" cy="${y}" r="${i % 7 === 0 ? 1.8 : 1}" opacity="${.14 + (i % 4) / 9}" fill="${ink}"/>`
  }).join('')
  return svg(width, height, `
    <defs>
      <radialGradient id="halo">
        <stop offset="0.3" stop-color="${accent}" stop-opacity=".85"/>
        <stop offset="0.55" stop-color="${accent}" stop-opacity=".20"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="surface" cx=".65" cy=".72" r=".73">
        <stop offset="0.52" stop-color="${ground}"/>
        <stop offset=".72" stop-color="${lift}"/>
        <stop offset=".91" stop-color="${accent}"/>
        <stop offset="1" stop-color="${ink}"/>
      </radialGradient>
      <linearGradient id="shade">
        <stop stop-color="${ground}" stop-opacity=".3"/>
        <stop offset=".54" stop-color="${ground}" stop-opacity=".85"/>
        <stop offset=".7" stop-color="${ground}" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="rim" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="${ink}"/><stop offset=".45" stop-color="${accent}"/><stop offset="1" stop-color="${lift}"/>
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="${ground}"/>
    ${stars}
    <g transform="${story ? 'translate(590 481) scale(1.75)' : 'translate(983 212)'}">
      <circle cy="-65" r="430" fill="url(#halo)"/>
      <g transform="rotate(-24)" fill="none" stroke="${ink}">
        <ellipse rx="340" ry="100" stroke-opacity=".32" />
        <ellipse rx="450" ry="144" stroke-opacity=".18" />
        <ellipse rx="527" ry="210" stroke-opacity=".16" stroke-dasharray="4 9" />
      </g>
      <circle r="178" fill="url(#surface)" stroke="url(#rim)" stroke-width="2"/>
      <g transform="rotate(-24)" fill="none">
        <path d="M-340 0A340 100 0 0 0 340 0" stroke="${ink}" stroke-opacity=".66" stroke-width="1.6"/>
        <path d="M-450 0A450 144 0 0 0 450 0" stroke="${accent}" stroke-opacity=".55"/>
        <circle cx="-220" cy="76.25" r="17" stroke="${ink}" stroke-opacity=".52"/>
        <circle cx="-220" cy="76.25" r="7" fill="${ink}"/>
      </g>
    </g>
    ${story ? '' : '<rect width="1200" height="630" fill="url(#shade)"/>'}`)
}

// Include the full four-module quiet zone and rasterize at integer multiples.
function qrImage(url: string, available: number) {
  const { size, data } = encode(url, { ecc: 'M', border: 4 })
  const pixels = Math.max(1, Math.floor(available / size)) * size
  let cells = ''
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) cells += 'M' + x + ' ' + y + 'h1v1h-1z'
  }))
  const src = svg(size, size, `<rect width="${size}" height="${size}" fill="${COLOR.ink}"/><path fill="${COLOR.ground}" d="${cells}"/>`)
  return <img width={pixels} height={pixels} alt="" src={src} />
}

export function MissionArtwork({ copy, story }: { copy: PrintCopy; story: boolean }) {
  const { ink, muted, accent } = COLOR
  const { width, height } = story ? STORY_SIZE : OG_CARD_SIZE
  const title = printText(copy.title, 88, copy.label)
  const detail = printText(copy.detail, 90, 'Explore the mission catalogue')
  const size = title.length <= 24 ? 82 : title.length <= 45 ? 65 : title.length <= 64 ? 54 : 46
  const count = copy.count ? '   /   ' + copy.count + (copy.count === 1 ? ' mission' : ' missions') : ''
  const margin = story ? 78 : 60
  return <div style={{ display: 'flex', width, height, color: ink, background: COLOR.ground }}>
    <img alt="" src={sky(story)} width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} />
    <div style={{ display: 'flex', alignItems: 'center', position: 'absolute', top: story ? 155 : 48, left: margin }}>
      <img alt="" width={story ? 64 : 42} height={story ? 64 : 42} src={MARK_INK} />
      <div style={{ fontSize: story ? 46 : 32, marginLeft: 14, letterSpacing: '-.04em', fontWeight: 700 }}>{siteConfig.name}</div>
    </div>
    <div style={{
      display: 'flex', position: 'absolute', top: story ? 910 : 110, left: margin, width: story ? 924 : 715,
      height: story ? 540 : 377, justifyContent: 'center', flexDirection: 'column',
    }}>
      <div style={{ fontSize: story ? 28 : 19, letterSpacing: '.13em', color: accent, textTransform: 'uppercase', fontWeight: 700 }}>{copy.label + count}</div>
      <div style={{ fontSize: story ? size + 20 : size, marginTop: story ? 30 : 17, fontWeight: 700, letterSpacing: '-.045em', lineHeight: 1.09, wordBreak: 'break-word' }}>{title}</div>
      {detail && <div style={{ fontSize: story ? 36 : 26, marginTop: story ? 34 : 22, lineHeight: 1.3, color: muted, wordBreak: 'break-word' }}>{detail}</div>}
    </div>
    <div style={{ display: 'flex', position: 'absolute', left: margin, bottom: story ? 210 : 54, fontSize: story ? 32 : 22, color: ink }}>
      {siteConfig.domain}
    </div>
    <div style={{ display: 'flex', position: 'absolute', right: margin, bottom: story ? 192 : 48, alignItems: 'flex-end' }}>
      <div style={{ fontSize: story ? 30 : 20, color: muted, marginRight: 22, marginBottom: 6 }}>Scan to explore</div>
      {qrImage(siteConfig.url + copy.path, story ? 225 : 160)}
    </div>
  </div>
}
