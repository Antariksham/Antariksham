'use client'

import { useEffect, useRef, useState } from 'react'
import { Satellite } from 'lucide-react'
import { lucyArtwork, missionArt, type Artwork } from '../services/artwork'

export function MissionArtwork({ id, name }: { id: string; name: string }) {
  const [lucy, setLucy] = useState<Artwork>()
  const [failed, setFailed] = useState('')
  const image = useRef<HTMLImageElement>(null)
  const art = id === 'lucy' ? lucy : missionArt[id]

  useEffect(() => {
    // A cached failure can fire before React attaches the error handler.
    const img = image.current
    if (art && img?.complete && !img.naturalWidth) setFailed(art.src)
  }, [art])

  useEffect(() => {
    if (id !== 'lucy') return
    const controller = new AbortController()
    fetch('/api/gallery?q=Lucy%20spacecraft', { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data?.images)) setLucy(lucyArtwork(data.images))
      })
      .catch(() => { /* Leave the satellite icon in place. */ })
    return () => controller.abort()
  }, [id])

  return (
    <figure style={{ margin: 0, background: 'var(--space-bg)', color: 'var(--space-star)' }}>
      <div style={{ display: 'grid', placeItems: 'center', aspectRatio: '16 / 9', position: 'relative', background: 'var(--space-glow)' }}>
        <Satellite size={52} strokeWidth={1.25} aria-hidden />
        {art && failed !== art.src && (
          // External agency assets use a plain img, outside Next's storage host allowlist.
          // eslint-disable-next-line @next/next/no-img-element
          <img ref={image} key={art.src} src={art.src} alt={art.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
            onError={() => setFailed(art.src)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: 'var(--space-bg)' }} />
        )}
      </div>
      <figcaption style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem', padding: '0.8rem 1rem', fontSize: '0.82rem' }}>
        <strong>{name}</strong>
        {art && (
          <a href={art.src} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} image from ${art.source}`}
            style={{ color: 'var(--space-text)', textDecoration: 'underline' }}>
            {art.source} ↗
          </a>
        )}
      </figcaption>
    </figure>
  )
}
