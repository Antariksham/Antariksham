'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy, ImageOff, Maximize2, X } from 'lucide-react'
import { SmartImage } from '@/components/ui/SmartImage'
import type { MediaItem } from '@/types/mission'
import type { JourneyStop, missionClock } from '../services/missionDetail'
import { externalUrl } from '../services/missionReports'
import css from './MissionDetail.module.css'

export function SectionNav({ links }: { links: { id: string; label: string }[] }) {
  const [active, setActive] = useState(links[0].id)
  const [copy, setCopy] = useState('')
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const sections = links.map(l => document.getElementById(l.id))
    const track = () => {
      const edge = (nav.current?.getBoundingClientRect().bottom || 0) + 40
      let id = links[0].id
      sections.forEach((section, i) => {
        if (section && section.getBoundingClientRect().top <= edge) id = links[i].id
      })
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) id = links[links.length - 1].id
      setActive(id)
    }
    track()
    window.addEventListener('scroll', track, { passive: true })
    window.addEventListener('resize', track)
    return () => {
      window.removeEventListener('scroll', track)
      window.removeEventListener('resize', track)
    }
  }, [links])
  useEffect(() => {
    const link = nav.current?.querySelector<HTMLAnchorElement>('[aria-current]')
    const list = link?.parentElement
    if (list && link) list.scrollLeft = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2
    setCopy('')
  }, [active])
  useEffect(() => {
    if (copy !== 'copied') return
    const timer = setTimeout(() => setCopy(''), 1800)
    return () => clearTimeout(timer)
  }, [copy])
  const share = async () => {
    const url = new URL(window.location.pathname, window.location.origin)
    url.hash = active
    try {
      await navigator.clipboard.writeText(url.href)
      setCopy('copied')
    } catch { setCopy(url.href) }
  }
  return (
    <nav ref={nav} className={css.nav} aria-label="Mission sections">
      <div>{links.map(l => <a key={l.id} href={'#' + l.id} aria-current={active === l.id ? 'location' : undefined}>{l.label}</a>)}</div>
      {copy && copy !== 'copied'
        ? <input aria-label="Section link" autoFocus readOnly value={copy} onFocus={e => e.target.select()} onBlur={() => setCopy('')} />
        : <button onClick={share} aria-label={copy ? 'Copied' : 'Copy section link'} title="Copy section link" aria-live="polite">
          {copy ? <Check size={17} /> : <Copy size={16} />}<span>{copy ? 'Copied' : 'Copy section'}</span>
        </button>}
    </nav>
  )
}

export function FlightClock({ clock }: { clock: NonNullable<ReturnType<typeof missionClock>> }) {
  const { mode, target } = clock
  const [now, setNow] = useState<number>()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function tick() {
      const t = Date.now()
      setNow(t)
      if (mode === 'countdown' && t >= target) return
      timer = setTimeout(tick, mode === 'days' ? 86400000 - t % 86400000 : 1000)
    }
    tick()
    return () => clearTimeout(timer)
  }, [mode, target])
  const countdown = mode === 'countdown'
  if (!countdown && now !== undefined && target > now) return null
  const seconds = now === undefined ? null : countdown
    ? Math.ceil((target - now) / 1000) : Math.floor((now - target) / 1000)
  let text = '—'
  if (seconds !== null) {
    if (countdown && seconds <= 0) text = 'Scheduled time reached. Awaiting confirmation.'
    else if (mode === 'days') text = Math.floor((now! - target) / 86400000).toLocaleString('en-US') + ' days'
    else text = Math.floor(seconds / 86400) + 'd ' + [3600, 60, 1].map((n, i) =>
      String(Math.floor(seconds / n) % (i ? 60 : 24)).padStart(2, '0')).join(':')
  }
  return <div className={css.clock}>
    <span>{countdown ? 'To scheduled launch' : mode === 'days' ? 'Since launch date · UTC' : 'Since launch'}</span>
    <strong role="timer">{text}</strong>
  </div>
}

export function MissionJourney({ stops }: { stops: JourneyStop[] }) {
  const [index, setIndex] = useState(stops.length - 1)
  const stop = stops[index]
  const track = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = track.current
    const selected = node?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (node && selected) node.scrollLeft = selected.offsetLeft - (node.clientWidth - selected.offsetWidth) / 2
  }, [index])
  return (
    <div className={css.journey}>
      <div ref={track} className={css.track} role="group" aria-label="Journey stages">
        <div className={css.route} style={{ minWidth: stops.length * 134 }}>
          {stops.map((s, i) => (
            <div className={css.stop} key={i}>
              {i < stops.length - 1 && <svg viewBox="0 0 200 84" preserveAspectRatio="none" aria-hidden>
                <path d="M0 81 Q100 -52 200 81" fill="none" stroke="currentColor" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
                <path d="M94 7 L109 15 L94 23 L98 15 Z" fill="currentColor" />
              </svg>}
              <button aria-pressed={i === index} onClick={() => setIndex(i)}>
                <i aria-hidden style={{ backgroundColor: s.body?.color }} data-body={s.body?.id} />
                <span>{s.name}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className={css.stage}>
        <div className={css.step}>
          <button aria-label="Previous stage" disabled={!index} onClick={() => setIndex(index - 1)}><ChevronLeft size={18} /></button>
          <span>{index + 1} / {stops.length}</span>
          <button aria-label="Next stage" disabled={index === stops.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight size={18} /></button>
        </div>
        <div aria-live="polite">
          <small>{stop.role}</small>
          <h3>{stop.name}</h3>
          {stop.detail && <p>{stop.detail}</p>}
          {stop.source && <a href={stop.source} target="_blank" rel="noopener noreferrer">Stage source ↗</a>}
          {stop.body && <p>{stop.body.name} · {stop.body.tagline} <a href={'/explore/solar-system?body=' + stop.body.id}>Explore {stop.body.name} →</a></p>}
        </div>
      </div>
    </div>
  )
}

export function Asset({ url, alt, icon = false }: { url: string; alt: string; icon?: boolean }) {
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const img = box.current?.querySelector('img')
    if (img?.complete && !img.naturalWidth) setFailed(true)
  }, [url])
  if (!externalUrl(url) || failed) return icon ? null : <span className={css.unavailable}><ImageOff size={18} /> Image unavailable</span>
  return <span ref={box} className={icon ? css.icon : css.asset} onErrorCapture={() => setFailed(true)}>
    <SmartImage src={url} alt={alt} width={icon ? 104 : 1280} height={icon ? 104 : 720} sizes={icon ? '70px' : '(max-width: 800px) 100vw, 960px'} />
  </span>
}

export function Attribution({ item }: { item: MediaItem }) {
  const credits = Array.from(new Set([item.credit, item.photographer, item.agency, item.copyright, item.license].filter(Boolean)))
  const source = externalUrl(item.sourceUrl)
  return <div className={css.caption}>
    {item.caption && <strong>{item.caption}</strong>}
    {credits.join(' · ')} {source && <a href={source} target="_blank" rel="noopener noreferrer">Source ↗</a>}
  </div>
}

export function MissionGallery({ images, name }: { images: MediaItem[]; name: string }) {
  const [index, setIndex] = useState<number | null>(null)
  const modal = useRef<HTMLDialogElement>(null)
  const current = index === null ? null : images[index]
  const open = !!current
  useEffect(() => {
    const node = modal.current
    if (!node || !open) return
    node.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { node.close(); document.body.style.overflow = overflow }
  }, [open])
  const step = (by: number) => setIndex(i => ((i ?? 0) + images.length + by) % images.length)
  const alt = (item: MediaItem, i: number) => item.alt || item.caption || name + ' image ' + (i + 1)
  return <>
    <div className={css.gallery}>
      {images.map((item, i) => <figure key={i}>
        <button aria-label={'Enlarge ' + alt(item, i)} onClick={() => setIndex(i)}>
          <Asset url={item.url} alt={alt(item, i)} /><Maximize2 size={18} />
        </button>
        <Attribution item={item} />
      </figure>)}
    </div>
    <dialog ref={modal} className={css.modal} aria-label="Mission gallery" onCancel={e => { e.preventDefault(); setIndex(null) }}
      onKeyDown={e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1) }}>
      {current && index !== null && <>
        <div className={css.step}>
          {images.length > 1 && <>
            <button onClick={() => step(-1)} aria-label="Previous image"><ChevronLeft /></button>
            <span aria-live="polite">{index + 1} / {images.length}</span>
            <button onClick={() => step(1)} aria-label="Next image"><ChevronRight /></button>
          </>}
          <a href={current.url} target="_blank" rel="noopener noreferrer">Original <ArrowUpRight size={14} /></a>
          <button onClick={() => setIndex(null)} aria-label="Close gallery"><X /></button>
        </div>
        <Asset key={index} url={current.url} alt={alt(current, index)} />
        <Attribution item={current} />
      </>}
    </dialog>
  </>
}
