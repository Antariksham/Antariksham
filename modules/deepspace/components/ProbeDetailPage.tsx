'use client'

import { useState, useEffect, useRef } from 'react'
import { PROBE_FACTS } from '../services/probeFacts'
import Link                                  from 'next/link'
import { MissionArtwork } from './MissionArtwork'
import { AU_KM } from '../services/horizons'
import { formatAU, formatSignalDelay, sourceLabel } from '../services/display'
import type { DeepSpaceProbe }               from '@/types/api'

function useMounted(): boolean {
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  return mounted
}

interface Props {
  probe:     DeepSpaceProbe
  allProbes: DeepSpaceProbe[]
}

// ── Helpers ────────────────────────────────────────────────────

function formatKm(au: number): string {
  const km = au * AU_KM
  if (km >= 1_000_000_000) return `${(km / 1_000_000_000).toFixed(3)}B km`
  if (km >= 1_000_000)     return `${(km / 1_000_000).toFixed(2)}M km`
  return `${Math.round(km).toLocaleString('en-US')} km`
}

function formatKmPerHour(kms: number): string {
  return `${Math.round(kms * 3600).toLocaleString('en-US')} km/h`
}

function missionAge(launchDate: string): string {
  const launch = new Date(launchDate)
  const now    = new Date()
  const ms     = now.getTime() - launch.getTime()
  const years  = ms / (1000 * 60 * 60 * 24 * 365.25)
  const days   = Math.floor(ms / (1000 * 60 * 60 * 24))
  return `${years.toFixed(1)} years (${days.toLocaleString('en-US')} days)`
}

function probeColor(id: string): string {
  switch (id) {
    case 'voyager-1':          return '#4f8ef7'
    case 'voyager-2':          return '#4f8ef7'
    case 'parker-solar-probe': return '#e74c3c'
    case 'europa-clipper':     return '#2ecc71'
    case 'lucy':               return '#f39c12'
    default:                   return '#4f8ef7'
  }
}

function probeIcon(id: string): string {
  switch (id) {
    case 'voyager-1':
    case 'voyager-2':          return '🛸'
    case 'parker-solar-probe': return '☀️'
    case 'europa-clipper':     return '🪐'
    case 'lucy':               return '🌌'
    default:                   return '🛰️'
  }
}

// ── Signal pulse visualizer ────────────────────────────────────

function SignalVisualizer({ delayHours, color }: { delayHours: number; color: string }) {
  const delayMs = Math.max(1000, Math.min(delayHours * 1000, 4000)) // cap animation at 4s

  return (
    <div style={{
      padding:      '20px',
      background:   'rgba(var(--ink),0.03)',
      borderRadius: '10px',
      border:       '1px solid rgba(var(--ink),0.08)',
    }}>
      <div style={{
        fontFamily:    'var(--font-mono)',
        fontSize: '12px',
        letterSpacing: '0.2em',
        textTransform: 'uppercase',
        color:         'rgba(var(--ink),0.55)',
        marginBottom:  '12px',
      }}>
        Signal journey · Earth → probe
      </div>

      {/* Visual track */}
      <div style={{ position: 'relative', height: '32px', marginBottom: '12px' }}>
        <div style={{
          position:   'absolute',
          top:        '15px',
          left:       0,
          right:      0,
          height:     '2px',
          background: 'rgba(var(--ink),0.08)',
        }} />
        {/* Earth */}
        <div style={{
          position:     'absolute',
          left:         0,
          top:          '8px',
          width:        '16px',
          height:       '16px',
          borderRadius: '50%',
          background:   '#4f8ef7',
          boxShadow:    '0 0 10px #4f8ef788',
        }} />
        {/* Probe */}
        <div style={{
          position:     'absolute',
          right:        0,
          top:          '8px',
          fontSize: '16px',
          lineHeight:   1,
        }}>
          {probeIcon('voyager-1')}
        </div>
        {/* Animated signal dot */}
        <div style={{
          position:     'absolute',
          top:          '11px',
          left:         '8px',
          width:        '10px',
          height:       '10px',
          borderRadius: '50%',
          background:   color,
          boxShadow:    `0 0 8px ${color}`,
          animation:    `signalTravel ${delayMs}ms linear infinite`,
        }} />
      </div>

      <div style={{
        fontFamily: 'var(--font-mono)',
        fontSize: '14px',
        color:      'var(--white)',
        fontWeight: 600,
      }}>
        {formatSignalDelay(delayHours)}
        <span style={{ fontWeight: 400, fontSize: '12px', color: 'rgba(var(--ink),0.55)', marginLeft: '8px' }}>
          estimated one-way light time
        </span>
      </div>

      <style>{`
        @keyframes signalTravel {
          0%   { left: 8px;   opacity: 0; }
          5%   { opacity: 1; }
          95%  { opacity: 1; }
          100% { left: calc(100% - 24px); opacity: 0; }
        }
      `}</style>
    </div>
  )
}

// ── Main detail page ───────────────────────────────────────────

export function ProbeDetailPage({ probe, allProbes }: Props) {
  const [currentProbe,  setCurrentProbe]  = useState<DeepSpaceProbe>(probe)
  const [liveProbes,    setLiveProbes]    = useState<DeepSpaceProbe[]>(allProbes)
  const [refreshing,    setRefreshing]    = useState(false)
  const mounted = useMounted()

  const color  = probeColor(probe.id)
  const facts  = PROBE_FACTS[probe.id]
  const otherProbes = liveProbes.filter(p => p.id !== probe.id)

  // useRef holds fetch logic — interval always calls the latest version
  // avoids stale closure problem with useCallback + setInterval
  const fetchRef = useRef<() => Promise<void>>(async () => {})

  fetchRef.current = async () => {
    setRefreshing(true)
    try {
      const res  = await fetch('/api/deep-space', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      if (data.probes?.length) setLiveProbes(data.probes)
      const updated = data.probes.find((p: DeepSpaceProbe) => p.id === probe.id)
      if (updated) setCurrentProbe(updated)
    } catch (_e) {
      // fail silently
    } finally {
      setRefreshing(false)
    }
  }

  // Stable refresh for manual button — always calls latest fetchRef
  const refresh = () => { fetchRef.current() }

  useEffect(() => {
    // Fetch fresh data immediately on mount — props may be stale from server render
    const timer = setTimeout(() => fetchRef.current(), 800)
    const id    = setInterval(() => fetchRef.current(), 60 * 60 * 1000)
    return () => { clearTimeout(timer); clearInterval(id) }
  }, []) // empty deps — interval never needs to re-register

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: 'calc(var(--nav-height) + 24px) 24px 80px' }}>

      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '32px' }}>
        <Link href="/live" style={{
          fontFamily:    'var(--font-mono)',
          fontSize: '12px',
          color:         'rgba(var(--ink),0.65)',
          textDecoration:'none',
          letterSpacing: '0.06em',
        }}>
          Live
        </Link>
        <span style={{ color: 'rgba(var(--ink),0.55)', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>→</span>
        <Link href="/live/deep-space" style={{
          fontFamily:    'var(--font-mono)',
          fontSize: '12px',
          color:         'rgba(var(--ink),0.65)',
          textDecoration:'none',
          letterSpacing: '0.06em',
        }}>
          Deep Space
        </Link>
        <span style={{ color: 'rgba(var(--ink),0.55)', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>→</span>
        <span style={{
          fontFamily:    'var(--font-mono)',
          fontSize: '12px',
          color:         color,
          letterSpacing: '0.06em',
        }}>
          {currentProbe.name}
        </span>
      </div>

      <div className="probe-detail-grid">

        {/* ── Left column ── */}
        <div>

          {/* Probe hero */}
          <div style={{
            background:   'var(--panel)',
            border:       `1px solid ${color}40`,
            borderRadius: '16px',
            overflow:     'hidden',
            marginBottom: '24px',
          }}>
            <div style={{ height: '4px', background: `linear-gradient(90deg, ${color}, transparent 70%)` }} />

            <MissionArtwork id={probe.id} name={probe.name} />
            <div style={{ padding: '32px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div>
                    <h1 style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize:   'clamp(28px, 4vw, 42px)',
                      fontWeight: 300,
                      color:      'var(--white)',
                      margin:     '0 0 6px',
                      lineHeight: 1.1,
                    }}>
                      {currentProbe.name}
                    </h1>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{
                        fontFamily:    'var(--font-mono)',
                        fontSize: '12px',
                        letterSpacing: '0.22em',
                        textTransform: 'uppercase',
                        color:         color,
                        fontWeight:    600,
                      }}>
                        {currentProbe.agency}
                      </span>
                      <span style={{ color: 'rgba(var(--ink),0.5)' }}>•</span>
                      <span style={{
                        fontFamily:    'var(--font-mono)',
                        fontSize: '12px',
                        color:         'rgba(var(--ink),0.65)',
                        letterSpacing: '0.08em',
                      }}>
                        {mounted ? `Launched ${new Date(currentProbe.launchDate).getFullYear()}` : ''}
                      </span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Description */}
              {facts && (
                <p style={{
                  fontFamily:  'var(--font-sans)',
                  fontSize: '16px',
                  color:       'rgba(var(--ink),0.9)',
                  lineHeight:  1.8,
                  margin:      '0 0 24px',
                }}>
                  {facts.description}
                </p>
              )}

              {/* Tags */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{
                  fontFamily:    'var(--font-mono)',
                  fontSize: '12px',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color:         'rgba(var(--ink),0.7)',
                  background:    'rgba(var(--ink),0.07)',
                  border:        '1px solid rgba(var(--ink),0.12)',
                  padding:       '5px 12px',
                  borderRadius:  '5px',
                }}>
                  {currentProbe.missionPhase}
                </span>
                {currentProbe.targetBody && (
                  <span style={{
                    fontFamily:    'var(--font-mono)',
                    fontSize: '12px',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color:         'rgba(var(--ink),0.7)',
                    background:    'rgba(var(--ink),0.07)',
                    border:        '1px solid rgba(var(--ink),0.12)',
                    padding:       '5px 12px',
                    borderRadius:  '5px',
                  }}>
                    Target: {currentProbe.targetBody}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Distance and speed */}
          <div style={{
            background:   'var(--panel)',
            border:       '1px solid rgba(var(--ink),0.1)',
            borderRadius: '16px',
            padding:      '28px',
            marginBottom: '24px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <span style={{
                  fontFamily:    'var(--font-mono)',
                  fontSize: '12px',
                  letterSpacing: '0.28em',
                  textTransform: 'uppercase',
                  color:         color,
                  display:       'block',
                  marginBottom:  '4px',
                }}>
                  Distance and speed
                </span>
                <span style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                  color:      'rgba(var(--ink),0.6)',
                }}>
                  {sourceLabel(currentProbe)}
                </span>
              </div>
              <button
                onClick={refresh}
                disabled={refreshing}
                style={{
                  fontFamily:    'var(--font-mono)',
                  fontSize: '12px',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color:         refreshing ? 'rgba(var(--ink),0.3)' : color,
                  background:    'transparent',
                  border:        `1px solid ${color}40`,
                  borderRadius:  '6px',
                  padding:       '6px 14px',
                  cursor:        refreshing ? 'not-allowed' : 'pointer',
                  fontWeight:    600,
                }}
              >
                {refreshing ? '…' : '↻ Refresh'}
              </button>
            </div>

            <div style={{
              display:             'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap:                 '24px',
              marginBottom:        '24px',
            }}>
              {/* Distance from Earth */}
              <div style={{ padding: '20px', background: 'rgba(var(--ink),0.04)', borderRadius: '10px', border: '1px solid rgba(var(--ink),0.08)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.55)', marginBottom: '10px' }}>
                  Distance from Earth
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '28px', fontWeight: 700, color: 'var(--white)', marginBottom: '6px', lineHeight: 1 }}>
                  {formatAU(currentProbe.distanceFromEarth)}
                  <span style={{ fontSize: '16px', fontWeight: 400, marginLeft: '6px', color: 'rgba(var(--ink),0.6)' }}>AU</span>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '14px', color: color }}>
                  {formatKm(currentProbe.distanceFromEarth)}
                </div>
              </div>

              {/* Distance from Sun */}
              <div style={{ padding: '20px', background: 'rgba(var(--ink),0.04)', borderRadius: '10px', border: '1px solid rgba(var(--ink),0.08)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.55)', marginBottom: '10px' }}>
                  Distance from Sun
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '28px', fontWeight: 700, color: 'var(--white)', marginBottom: '6px', lineHeight: 1 }}>
                  {formatAU(currentProbe.distanceFromSun)}
                  <span style={{ fontSize: '16px', fontWeight: 400, marginLeft: '6px', color: 'rgba(var(--ink),0.6)' }}>AU</span>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '14px', color: '#f39c12' }}>
                  {formatKm(currentProbe.distanceFromSun)}
                </div>
              </div>

              {/* Velocity */}
              <div style={{ padding: '20px', background: 'rgba(var(--ink),0.04)', borderRadius: '10px', border: '1px solid rgba(var(--ink),0.08)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.55)', marginBottom: '10px' }}>
                  Speed relative to Sun
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '28px', fontWeight: 700, color: 'var(--white)', marginBottom: '6px', lineHeight: 1 }}>
                  {currentProbe.velocity.toFixed(1)}
                  <span style={{ fontSize: '16px', fontWeight: 400, marginLeft: '6px', color: 'rgba(var(--ink),0.6)' }}>km/s</span>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '14px', color: 'rgba(var(--ink),0.6)' }}>
                  {formatKmPerHour(currentProbe.velocity)}
                </div>
              </div>

              {/* Mission age */}
              <div style={{ padding: '20px', background: 'rgba(var(--ink),0.04)', borderRadius: '10px', border: '1px solid rgba(var(--ink),0.08)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.55)', marginBottom: '10px' }}>
                  Mission Duration
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 600, color: 'var(--white)', lineHeight: 1.4 }}>
                  {mounted ? missionAge(currentProbe.launchDate) : '—'}
                </div>
              </div>
            </div>

            {/* Signal delay visualizer */}
            <SignalVisualizer delayHours={currentProbe.signalDelay} color={color} />
          </div>

          {/* Achievements */}
          {facts && (
            <div style={{
              background:   'var(--panel)',
              border:       '1px solid rgba(var(--ink),0.1)',
              borderRadius: '16px',
              padding:      '28px',
              marginBottom: '24px',
            }}>
              <span style={{
                fontFamily:    'var(--font-mono)',
                fontSize: '12px',
                letterSpacing: '0.28em',
                textTransform: 'uppercase',
                color:         color,
                display:       'block',
                marginBottom:  '18px',
              }}>
                Key Achievements
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {facts.achievements.map((a, i) => (
                  <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <span style={{ color: color, fontSize: '16px', flexShrink: 0, marginTop: '1px' }}>✦</span>
                    <span style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '15px',
                      color:      'rgba(var(--ink),0.85)',
                      lineHeight: 1.6,
                    }}>
                      {a}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Instruments */}
          {facts && (
            <div style={{
              background:   'var(--panel)',
              border:       '1px solid rgba(var(--ink),0.1)',
              borderRadius: '16px',
              padding:      '28px',
            }}>
              <span style={{
                fontFamily:    'var(--font-mono)',
                fontSize: '12px',
                letterSpacing: '0.28em',
                textTransform: 'uppercase',
                color:         color,
                display:       'block',
                marginBottom:  '18px',
              }}>
                Science Instruments
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {facts.instruments.map((inst, i) => (
                  <div key={i} style={{
                    padding:      '12px 16px',
                    background:   'rgba(var(--ink),0.04)',
                    borderRadius: '8px',
                    border:       '1px solid rgba(var(--ink),0.07)',
                    fontFamily:   'var(--font-sans)',
                    fontSize: '15px',
                    color:        'rgba(var(--ink),0.8)',
                  }}>
                    {inst}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Right sidebar ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* Mission facts */}
          {facts && (
            <div style={{
              background:   'var(--panel)',
              border:       '1px solid rgba(var(--ink),0.1)',
              borderRadius: '16px',
              padding:      '22px',
            }}>
              <span style={{
                fontFamily:    'var(--font-mono)',
                fontSize: '12px',
                letterSpacing: '0.28em',
                textTransform: 'uppercase',
                color:         color,
                display:       'block',
                marginBottom:  '16px',
              }}>
                Mission Facts
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0px' }}>
                {facts.keyFacts.filter(f => f.value).map((fact, i, arr) => (
                  <div key={i} style={{
                    padding:      '12px 0',
                    borderBottom: i < arr.length - 1 ? '1px solid rgba(var(--ink),0.07)' : 'none',
                  }}>
                    <div style={{
                      fontFamily:    'var(--font-mono)',
                      fontSize: '11px',
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color:         'rgba(var(--ink),0.6)',
                      marginBottom:  '4px',
                    }}>
                      {fact.label}
                    </div>
                    <div style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '14px',
                      color:      'var(--white)',
                      lineHeight: 1.4,
                    }}>
                      {fact.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Other probes */}
          <div style={{
            background:   'var(--panel)',
            border:       '1px solid rgba(var(--ink),0.1)',
            borderRadius: '16px',
            padding:      '22px',
          }}>
            <span style={{
              fontFamily:    'var(--font-mono)',
              fontSize: '12px',
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color:         'rgba(var(--ink),0.65)',
              display:       'block',
              marginBottom:  '16px',
            }}>
              Other Probes
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {otherProbes.map(p => (
                <Link
                  key={p.id}
                  href={`/live/deep-space/${p.id}`}
                  style={{ textDecoration: 'none' }}
                >
                  <div
                    style={{
                      display:      'flex',
                      alignItems:   'center',
                      gap:          '10px',
                      padding:      '10px 12px',
                      borderRadius: '8px',
                      background:   'transparent',
                      transition:   'background 0.15s',
                      cursor:       'pointer',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(var(--ink),0.05)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span style={{ fontSize: '18px', flexShrink: 0 }}>{probeIcon(p.id)}</span>
                    <div>
                      <div style={{
                        fontFamily:  'var(--font-sans)',
                        fontSize: '14px',
                        color:       'var(--white)',
                        fontWeight:  500,
                        marginBottom:'2px',
                      }}>
                        {p.name}
                      </div>
                      <div style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '12px',
                        color:      probeColor(p.id),
                      }}>
                        {formatAU(p.distanceFromSun)} AU from Sun{!p.liveData && ' · May 2026 estimate'}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Back button */}
          <Link
            href="/live/deep-space"
            style={{
              display:       'block',
              textAlign:     'center',
              fontFamily:    'var(--font-mono)',
              fontSize: '12px',
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color:         'rgba(var(--ink),0.6)',
              textDecoration:'none',
              padding:       '12px',
              background:    'rgba(var(--ink),0.04)',
              border:        '1px solid rgba(var(--ink),0.1)',
              borderRadius:  '10px',
              transition:    'background 0.15s',
            }}
            onMouseEnter={e => ((e.target as HTMLElement).style.background = 'rgba(var(--ink),0.08)')}
            onMouseLeave={e => ((e.target as HTMLElement).style.background = 'rgba(var(--ink),0.04)')}
          >
            ← Back to Deep Space Tracker
          </Link>

        </div>
      </div>
    </div>
  )
}
