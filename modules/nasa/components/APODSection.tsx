import type { NASAApod } from '@/types/api'
import { SmartImage } from '@/components/ui/SmartImage'

interface Props {
  apod: NASAApod | null
}

export function APODSection({ apod }: Props) {

  // The NASA feed can be temporarily unavailable.
  if (!apod) {
    return (
      <div style={{ background: 'var(--black)', minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', padding: '48px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔭</div>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.25em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.55)' }}>
            Astronomy Picture of the Day
          </span>
          <p style={{ color: 'rgba(var(--ink),0.55)', marginTop: '12px', fontSize: '14px', fontFamily: 'var(--font-sans)' }}>
            The picture is temporarily unavailable.{' '}
            <a className="body-link" href="https://science.nasa.gov/apod/">Visit NASA’s APOD page</a>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: 'var(--black)', minHeight: '100vh', paddingTop: 'var(--nav-height)' }}>

      {/* ── Page header ─────────────────────────────── */}
      {/* padding lives on the inner 900px box (like the main content below) so
          the header text aligns with the image; border stays full-width. */}
      <div style={{ borderBottom: '1px solid rgba(var(--ink),0.08)', padding: 'clamp(32px,5vw,56px) 0 28px' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', padding: '0 clamp(20px,5vw,48px)' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.25em', textTransform: 'uppercase', color: '#4f8ef7', display: 'block', marginBottom: '10px' }}>
            NASA
          </span>
          <h1 style={{ fontFamily: 'var(--font-sans)', fontSize: 'clamp(28px,4vw,44px)', fontWeight: 300, color: 'var(--white)', margin: '0 0 8px', letterSpacing: '-0.01em' }}>
            Astronomy Picture of the Day
          </h1>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'rgba(var(--ink),0.55)', letterSpacing: '0.1em', margin: 0 }}>
            {apod.date}
          </p>
        </div>
      </div>

      {/* ── Main content ─────────────────────────────── */}
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: 'clamp(32px,5vw,56px) clamp(20px,5vw,48px)' }}>

        {/* Image or Video */}
        {/* aspect-ratio reserves the box before the bytes land. This image was
            `height: auto` with nothing to compute a height from, so the whole
            page below it jumped once NASA's (often very large) photo arrived.
            16/9 is a presentational choice, not a claim about the source: the
            image is object-fit: cover inside it, exactly as before. */}
        {apod.mediaType === 'image' ? (
          <div style={{
            width: '100%', aspectRatio: '16 / 9', maxHeight: '70vh',
            borderRadius: '16px', overflow: 'hidden', marginBottom: '36px',
            background: 'var(--panel)',
          }}>
            {/* The page's LCP image, so `priority`. NASA's own host is not on
                the optimiser allow-list, so SmartImage renders the same plain
                <img> as before today — but the day APOD is mirrored to Supabase
                or Cloudinary it starts emitting a srcset with no edit here. */}
            <SmartImage
              src={apod.hdurl || apod.url}
              alt={apod.title}
              width={1600}
              height={900}
              sizes="(max-width: 900px) 100vw, 900px"
              priority
              style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
            />
          </div>
        ) : apod.playback === 'file' ? (
          <video controls playsInline preload="metadata" src={apod.url} aria-label={apod.title}
            style={{ width: '100%', maxHeight: '70vh', marginBottom: '36px' }} />
        ) : apod.playback === 'embed' ? (
          <div style={{ width: '100%', aspectRatio: '16/9', borderRadius: '16px', overflow: 'hidden', marginBottom: '36px', background: 'var(--panel)' }}>
            <iframe
              src={apod.url}
              title={apod.title}
              style={{ width: '100%', height: '100%', border: 'none' }}
              allowFullScreen
            />
          </div>
        ) : null}

        <p style={{ marginBottom: '20px' }}>
          <a className="body-link" href={apod.sourceUrl} target="_blank" rel="noopener noreferrer">
            {apod.mediaType === 'video' ? 'Watch on NASA' : 'View on NASA'} ↗
          </a>
        </p>

        {/* Title */}
        <h2 style={{ fontFamily: 'var(--font-sans)', fontSize: 'clamp(22px,3vw,34px)', fontWeight: 400, color: 'var(--white)', lineHeight: 1.2, margin: '0 0 20px', letterSpacing: '-0.01em' }}>
          {apod.title}
        </h2>

        {/* Copyright */}
        {apod.copyright && (
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.55)', margin: '0 0 24px' }}>
            © {apod.copyright.trim()}
          </p>
        )}

        {/* Explanation */}
        <div style={{ borderTop: '1px solid rgba(var(--ink),0.08)', paddingTop: '28px' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.25em', textTransform: 'uppercase', color: '#4f8ef7', display: 'block', marginBottom: '16px' }}>
            Explanation
          </span>
          <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'clamp(15px,1.8vw,17px)', color: 'rgba(var(--ink),0.9)', lineHeight: 1.85, margin: 0 }}>
            {apod.explanation}
          </p>
        </div>

        {/* Back link */}
        <div style={{ marginTop: '48px', paddingTop: '28px', borderTop: '1px solid rgba(var(--ink),0.08)' }}>
          <a href="/live" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#4f8ef7', textDecoration: 'none' }}>
            ← Back to Live
          </a>
        </div>
      </div>
    </div>
  )
}
