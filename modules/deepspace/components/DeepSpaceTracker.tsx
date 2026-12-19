'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import type { DeepSpaceProbe } from '@/types/api'
import { AU_KM } from '../services/horizons'
import { formatAU, formatSignalDelay, sourceLabel } from '../services/display'
import { MissionArtwork } from './MissionArtwork'

const BLURBS: Record<string, string> = {
  'voyager-1': 'The most distant human-made object ever built — now drifting through interstellar space beyond the Sun’s heliosphere.',
  'voyager-2': 'The only spacecraft to visit all four giant planets, and the second to reach interstellar space.',
  'parker-solar-probe': 'The fastest object humans have ever built, diving repeatedly through the Sun’s corona to touch our star.',
  'europa-clipper': 'En route to Jupiter’s ocean moon Europa to investigate whether it could harbour the conditions for life.',
  'lucy': 'On a twelve-year tour of the Trojan asteroids — fossils of the early Solar System locked in Jupiter’s orbit.',
  'new-horizons': 'The first spacecraft to explore Pluto up close, now voyaging deeper into the Kuiper Belt at the Solar System’s frozen frontier.',
  'juice': 'ESA’s Jupiter Icy Moons Explorer — cruising toward Ganymede to study Jupiter’s potentially habitable ocean worlds.',
}

// ── Formatting ────────────────────────────────────────────────
const nf = new Intl.NumberFormat('en-US')
function formatDistance(km: number, live: boolean) {
  if (live) return nf.format(Math.round(km)) + ' km'
  const billion = km >= 1e9
  return '≈' + (km / (billion ? 1e9 : 1e6)).toPrecision(km >= 1e10 ? 4 : 3) + (billion ? ' billion km' : ' million km')
}

const daysSince = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000)

interface Props {
  initialProbes: DeepSpaceProbe[]
}

export function DeepSpaceTracker({ initialProbes }: Props) {
  const [probes, setProbes] = useState(initialProbes)
  const [mounted, setMounted] = useState(false)

  // Live refresh from the API-proxy (real NASA Horizons vectors, cached fallback)
  useEffect(() => {
    setMounted(true)
    let alive = true
    async function load() {
      try {
        const res = await fetch('/api/deep-space')
        if (!res.ok) return
        const data = await res.json()
        const next: DeepSpaceProbe[] = Array.isArray(data) ? data : data.probes
        if (alive && Array.isArray(next) && next.length) {
          setProbes(next)
        }
      } catch { /* keep current */ }
    }
    load()
    const id = setInterval(load, 60_000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  const count = probes.filter(p => p.liveData).length
  const complete = count === probes.length
  const farthest = probes.reduce((a, b) => (b.distanceFromSun > a.distanceFromSun ? b : a), probes[0])
  const longest = probes.reduce((a, b) => (b.signalDelay > a.signalDelay ? b : a), probes[0])

  return (
    <div style={{ paddingTop: 'var(--nav-height)' }}>

      {/* ── Hero ─────────────────────────────────────────── */}
      <section style={{ position: 'relative', overflow: 'hidden', minHeight: '38vh', display: 'flex', alignItems: 'flex-end', background: '#05060c' }}>
        <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 20% 50%, rgba(79,142,247,0.14) 0%, transparent 60%), radial-gradient(ellipse at 80% 30%, rgba(120,60,220,0.12) 0%, transparent 50%), radial-gradient(ellipse at 50% 110%, rgba(20,20,60,0.85) 0%, transparent 70%)' }} />
        <Starfield />
        <div className="container" style={{ position: 'relative', zIndex: 1, padding: '2rem 1.5rem 2.5rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-sans)', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', color: '#7fb0ff', border: '1px solid rgba(79,142,247,0.35)', padding: '0.3rem 0.8rem', borderRadius: '20px', background: 'rgba(79,142,247,0.1)', marginBottom: '1rem' }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#4f8ef7', boxShadow: '0 0 8px #4f8ef7', animation: 'blink 1.4s infinite' }} />
            {complete ? 'NASA JPL Horizons' : count ? 'Horizons + reference estimates' : 'Reference estimates · May 2026'}
          </span>
          <h1 style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 'clamp(2rem, 5vw, 3.4rem)', letterSpacing: '-0.02em', lineHeight: 1.08, color: '#ffffff', margin: 0 }}>
            Deep Space <span style={{ color: '#4f8ef7' }}>Mission</span> Tracker
          </h1>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.75rem', marginTop: '1.5rem' }}>
            <HeroStat value={String(probes.length)} label="Missions tracked" />
            <HeroStat value={`${farthest.liveData ? '' : '≈'}${farthest.distanceFromSun.toFixed(1)} AU`} label={`Farthest from Sun · ${farthest.name}`} />
            <HeroStat value={`≈${formatSignalDelay(longest.signalDelay)}`} label="Longest one-way delay" />
            <HeroStat value="299,792" label="Speed of Light (km/s)" />
          </div>
        </div>
      </section>

      {/* ── Missions ─────────────────────────────────────── */}
      <main className="container" style={{ padding: '3rem 1.5rem 5rem' }}>
        <div className="section-head" style={{ marginBottom: '1.75rem' }}>
          <div>
            <h2 className="section-title">Spacecraft in Deep Space</h2>
            <p style={{ color: 'var(--dim)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
              {count ? `${count} of ${probes.length} positions from NASA JPL Horizons.` : 'Showing reference estimates from May 2026.'}
              {count > 0 && !complete && ' Other values are reference estimates from May 2026.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {probes.map(p => (
            <MissionCard key={p.id} probe={p} mounted={mounted} />
          ))}
        </div>

        <p style={{ marginTop: '3rem', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: '720px' }}>
          All communication with deep-space spacecraft travels at the speed of light — 299,792 km per second.
          No matter how powerful the antenna, signals cannot travel faster. A command sent to Voyager&nbsp;1 today
          won’t arrive for nearly a day, and its reply takes just as long to return.
        </p>
        <section aria-labelledby="more-missions" style={{ marginTop: '3rem' }}>
          <h2 id="more-missions" className="section-title">More mission artwork</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '1.5rem', marginTop: '1.25rem' }}>
            <MissionArtwork id="osiris-rex" name="OSIRIS-REx" />
            <MissionArtwork id="webb" name="James Webb Space Telescope" />
          </div>
        </section>
      </main>
    </div>
  )
}

// ── Hero stat ─────────────────────────────────────────────────
function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: '1.15rem', fontWeight: 800, color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      <span style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.5)' }}>{label}</span>
    </div>
  )
}

// ── Mission card (data-driven) ────────────────────────────────
function MissionCard({ probe, mounted }: { probe: DeepSpaceProbe; mounted: boolean }) {
  const sunKm = probe.distanceFromSun * AU_KM
  const earthKm = probe.distanceFromEarth * AU_KM
  const days    = daysSince(probe.launchDate)
  const journey = Math.min(100, (Math.log10(Math.max(probe.distanceFromSun, 0.04)) - Math.log10(0.04)) / (Math.log10(180) - Math.log10(0.04)) * 100)

  return (
    <article style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', overflow: 'hidden' }}>
      <div className="ds-card-inner" style={{ display: 'grid', gridTemplateColumns: '38% minmax(0, 1fr)' }}>

        <div style={{ background: 'var(--surface)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <MissionArtwork id={probe.id} name={probe.name} />
          <p style={{ fontSize: '0.9rem', color: 'var(--dim)', lineHeight: 1.65, margin: '1.25rem 1.5rem' }}>
            {BLURBS[probe.id]}
          </p>
        </div>

        {/* Data panel */}
        <div style={{ padding: '1.5rem 1.75rem', display: 'flex', flexDirection: 'column', gap: '1.1rem', minWidth: 0 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: '1.5rem', fontWeight: 900, letterSpacing: '-0.5px', lineHeight: 1.2, color: 'var(--text-primary)' }}>{probe.name}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5, marginTop: '0.3rem' }}>
              {probe.agency} · {probe.missionPhase} · {probe.targetBody} · Launched {new Date(probe.launchDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })}
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem 1.25rem' }}>
            <div style={{ color: 'var(--accent)', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.75rem' }}>
              {sourceLabel(probe)}
            </div>
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '1rem', margin: 0 }}>
              {Object.entries({ Earth: earthKm, Sun: sunKm }).map(([body, km]) => (
                <div key={body}>
                  <dt style={{ fontSize: '0.78rem', color: 'var(--dim)' }}>Distance from {body}</dt>
                  <dd style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatDistance(km, probe.liveData)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(124px, 1fr))', gap: '0.75rem' }}>
            <MStat value={formatAU(probe.distanceFromEarth)} label="From Earth (AU)" color="var(--accent)" />
            <MStat value={formatAU(probe.distanceFromSun)} label="From Sun (AU)" color="var(--accent)" />
            <MStat value={mounted ? nf.format(days) : '—'} label="Days Since Launch" />
            <MStat value={probe.velocity.toFixed(1)} label="Speed relative to Sun (km/s)" />
          </div>

          {/* Signal */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.85rem 1rem' }}>
            <span style={{ fontSize: '1.4rem' }}>📡</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.66rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)' }}>Estimated one-way light time from Earth</div>
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{formatSignalDelay(probe.signalDelay)}</div>
            </div>
          </div>

          {/* Journey */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
              <span>☉ Sun</span><span>Interstellar space →</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: 'var(--bg-secondary)', border: '1px solid var(--border)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${journey}%`, borderRadius: 4, background: 'linear-gradient(90deg, var(--accent), #7b4fe0)', transition: 'width 1s ease' }} />
            </div>
          </div>

          <Link href={`/live/deep-space/${probe.id}`} style={{ fontFamily: 'var(--font-sans)', fontSize: '0.78rem', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--accent)', textDecoration: 'none' }}>
            Mission details →
          </Link>
        </div>
      </div>

      <style>{`@media (max-width: 720px){ .ds-card-inner{ grid-template-columns: 1fr !important; } }`}</style>
    </article>
  )
}

function MStat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.75rem 0.9rem', minWidth: 0 }}>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: '0.98rem', fontWeight: 800, lineHeight: 1.2, marginBottom: '0.2rem', fontVariantNumeric: 'tabular-nums', color: color || 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
      <div style={{ fontSize: '0.63rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', lineHeight: 1.3 }}>{label}</div>
    </div>
  )
}

// ── Decorative starfield for the hero ─────────────────────────
function Starfield() {
  const stars = [
    [8, 30], [18, 62], [27, 20], [36, 78], [44, 40], [52, 15],
    [61, 68], [70, 34], [78, 82], [86, 24], [92, 55], [14, 84],
  ]
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0 }}>
      {stars.map(([x, y], i) => (
        <span key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: i % 4 === 0 ? 3 : 2, height: i % 4 === 0 ? 3 : 2, borderRadius: '50%', background: 'rgba(255,255,255,0.7)', animation: `blink ${2 + (i % 3)}s infinite` }} />
      ))}
    </div>
  )
}
