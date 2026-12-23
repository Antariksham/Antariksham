'use client'

import { useState, useCallback } from 'react'
import { ArrowRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Orbit, Rocket, Satellite, SatelliteDish, Telescope } from 'lucide-react'
import { SmartImage, CARD_IMAGE_SIZES } from '@/components/ui/SmartImage'
import { formatDate } from '@/lib/utils'
import type { MissionCard } from '@/types/mission'
import type { MissionOverview } from '../services/missionControl'
import { statusMeta, typeLabel } from '../services/missionClassification'
import css from './MissionControl.module.css'

export function ControlHeader({ overview, showGuides }: { overview: MissionOverview | null; showGuides?: boolean }) {
  return (
    <header className={css.heading}>
      <div>
        <h1>Mission Control</h1>
        {showGuides && <a className={css.guides} href="#guides">Browse mission guides ↓</a>}
      </div>
      {overview && <dl className={css.stats}>
        <div><dt>Missions</dt><dd>{overview.total}</dd></div>
        <div><dt>Active</dt><dd>{overview.active}</dd></div>
        <div><dt>Upcoming</dt><dd>{overview.upcoming}</dd></div>
        <div><dt>Agencies</dt><dd>{overview.agencies}</dd></div>
      </dl>}
    </header>
  )
}

const FALLBACK_ICONS: Partial<Record<MissionCard['missionType'], typeof Satellite>> = {
  telescope: Telescope, crewed: Rocket, flyby: SatelliteDish,
}

export function MissionImage({ mission, hero = false, alt = '', sizes }: { mission: Pick<MissionCard, 'missionType' | 'featuredImage'>; hero?: boolean; alt?: string; sizes?: string }) {
  const [failed, setFailed] = useState(false)
  const src = mission.featuredImage
  const Icon = FALLBACK_ICONS[mission.missionType] || Satellite
  const checkImage = useCallback((node: HTMLDivElement | null) => {
    // A remote image can fail before React attaches its error handler.
    const image = node?.querySelector('img')
    if (image?.complete && !image.naturalWidth) setFailed(true)
  }, [])
  return (
    <div className={css.art} aria-hidden={!alt} ref={checkImage} onErrorCapture={() => setFailed(true)}>
      <div className={css.fallback} data-kind={mission.missionType}>
        <Icon size={64} strokeWidth={1.15} />
      </div>
      {src && !failed && <SmartImage src={src} alt={alt} width={hero ? 1440 : 800} height={hero ? 800 : 450}
        sizes={sizes ?? (hero ? '(max-width: 1200px) 100vw, 1152px' : CARD_IMAGE_SIZES)} priority={hero} />}
    </div>
  )
}

export function MissionSpotlight({ slides }: { slides: MissionCard[] }) {
  const [index, setIndex] = useState(0)
  if (!slides.length) return null
  const current = index % slides.length
  const mission = slides[current]
  const move = (step: number) => setIndex((current + step + slides.length) % slides.length)
  return (
    <section className={css.hero} aria-label="Mission spotlight" aria-roledescription="carousel">
      <MissionImage key={mission.id + mission.featuredImage} mission={mission} hero />
      <div className={css.copy} aria-live="polite" aria-atomic="true">
        {slides.map((item, i) => (
          <div key={item.id} className={css.slide} aria-hidden={current !== i}>
            <span className={css.kicker}><Orbit size={18} aria-hidden />Mission spotlight</span>
            <h2>{item.name}</h2>
            <div className={css.facts}>
              {item.agency && <span>{item.agency.shortName || item.agency.name}</span>}
              {item.destination && <span>{item.destination}</span>}
              <span>{statusMeta(item.status).label}</span>
            </div>
            {item.description && <p>{item.description}</p>}
            <a className={`btn ${css.cta}`} data-mission-action="profile" href={`/mission/${item.slug}`} aria-label={`Explore mission: ${item.name}`}>
              Explore mission <ArrowRight size={17} aria-hidden />
            </a>
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className={css.controls}>
          <span>{String(current + 1).padStart(2, '0')} <span>/ {String(slides.length).padStart(2, '0')}</span></span>
          <button type="button" aria-label="Previous mission" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
          <button type="button" aria-label="Next mission" onClick={() => move(1)}><ChevronRight size={20} /></button>
        </div>
      )}
    </section>
  )
}

export function UpcomingMilestones({ overview }: { overview: MissionOverview | null }) {
  const events = overview?.milestones
  return (
    <section className={css.milestones} aria-labelledby="milestone-heading">
      <div className={css.bar}>
        <h2 id="milestone-heading"><CalendarDays size={20} aria-hidden /> Upcoming milestones</h2>
        <a href="/live/launches">Launch schedule <ArrowUpRight size={16} aria-hidden /></a>
      </div>
      {events?.length ? (
        <ol className={css.events}>
          {events.map(event => (
            <li key={event.slug + event.date + event.title}>
              <a data-mission-action="profile" href={`/mission/${event.slug}`}>
                <time dateTime={event.date}>{formatDate(event.date)}</time>
                <strong>{event.title}</strong>
                <span>{event.mission}</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p>{overview ? 'No upcoming milestones have reviewed dates yet.' : 'Milestone dates are temporarily unavailable.'}</p>
      )}
    </section>
  )
}

export function MissionGridCard({ mission }: { mission: MissionCard }) {
  const status = statusMeta(mission.status)
  return (
    <a data-mission-action="profile" href={`/mission/${mission.slug}`} className={`card ${css.card}`} aria-label={`${mission.name}, ${status.label}`}>
      <div className={css.photo}>
        <MissionImage key={mission.featuredImage} mission={mission} />
        <span className={css.badge}><i style={{ background: status.color }} />{status.label}</span>
      </div>
      <div className="card-body">
        <div className={css.meta}>
          {mission.agency && <strong>{mission.agency.shortName || mission.agency.name}</strong>}
          {mission.missionType && <span>{typeLabel(mission.missionType)}</span>}
        </div>
        <h3 className="card-title">{mission.name}<ArrowUpRight size={19} aria-hidden /></h3>
        {mission.description && <p className="card-excerpt">{mission.description}</p>}
        {(mission.destination || mission.launchLabel) && (
          <dl className={css.footer}>
            {mission.destination && <div><dt>Destination</dt><dd>{mission.destination}</dd></div>}
            {mission.launchLabel && <div><dt>Launch</dt><dd>{mission.launchLabel}</dd></div>}
          </dl>
        )}
      </div>
    </a>
  )
}
