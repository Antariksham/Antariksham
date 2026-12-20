'use client'

import { useRef, useState } from 'react'
import { Sparkles, FileCode, Image as ImageIcon, X } from 'lucide-react'
import { MediaLibrary } from '@/modules/admin/components/MediaLibrary'
import { RichEditor, type RichEditorHandle } from './RichEditor'
import { sanitizeHtml } from './sanitizeHtml'
import { probeImageSize } from './imageDimensions'
import { articleImageHtml, type ArticleImage } from './articleImage'
import { ImageCaption } from '@/modules/articles/components/ImageCaption'

/**
 * The article body editor. Wraps the block-based RichEditor with a Rich ⇄ HTML
 * source toggle (backward-compatible: every existing article is just HTML) and
 * an image picker wired to the Media Library. Emits clean semantic HTML that
 * the public `.article-body` renderer already styles.
 */
export function ContentEditorField({
  value, onChange, lang = 'en',
}: {
  value:    string
  onChange: (html: string) => void
  /** Content language — forwarded to the editor (lang attribute + reading font). */
  lang?:    string
}) {
  const [mode, setMode] = useState<'rich' | 'html'>('rich')
  const [showMedia, setShowMedia] = useState(false)
  const richRef = useRef<RichEditorHandle>(null)

  const [image, setImage] = useState<ArticleImage | null>(null)
  const [inserting, setInserting] = useState(false)

  function closePicker() {
    if (inserting) return
    setImage(null)
    setShowMedia(false)
  }

  async function insertImage() {
    if (!image || inserting) return
    setInserting(true)
    try {
      if (mode === 'rich') {
        await richRef.current?.insertImage(image)
      } else {
        const size = await probeImageSize(image.src)
        onChange((value ? value + '\n' : '') + articleImageHtml(image, size) + '\n')
      }
      setImage(null)
      setShowMedia(false)
    } finally {
      setInserting(false)
    }
  }

  return (
    <div>
      {/* Rich / HTML toggle */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px', marginBottom: '8px' }}>
        <ModeBtn active={mode === 'rich'} icon={Sparkles}  label="Rich"        onClick={() => setMode('rich')} />
        <ModeBtn active={mode === 'html'} icon={FileCode}  label="HTML source" onClick={() => { if (mode === 'rich') onChange(sanitizeHtml(value)); setMode('html') }} />
        {mode === 'html' && <ModeBtn active={false} icon={ImageIcon} label="Insert image" onClick={() => setShowMedia(true)} />}
      </div>

      {mode === 'rich' ? (
        <RichEditor
          ref={richRef}
          value={value}
          onChange={onChange}
          onPickImage={() => setShowMedia(true)}
          lang={lang}
        />
      ) : (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={'<p>Start writing your article…</p>'}
          rows={22}
          lang={lang}
          spellCheck={false}
          style={{
            width: '100%', padding: '14px', background: 'var(--black)',
            border: '1px solid var(--border)', borderRadius: '7px',
            color: 'var(--white)', fontFamily: 'var(--font-mono)', fontSize: '13px',
            lineHeight: 1.7, resize: 'vertical', outline: 'none', boxSizing: 'border-box',
          }}
        />
      )}

      {/* Media picker modal */}
      {showMedia && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
          onClick={e => { if (e.target === e.currentTarget) closePicker() }}
        >
          <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '12px', width: '100%', maxWidth: '760px', maxHeight: '86vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(var(--ink),0.85)' }}>
                Insert Image
              </span>
              <button type="button" aria-label="Close image picker" disabled={inserting} onClick={closePicker} style={{ background: 'none', border: 'none', color: 'rgba(var(--ink),0.8)', cursor: 'pointer', display: 'flex' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '20px' }}>
              {image ? (
                <ImageDetails image={image} onChange={setImage} onInsert={insertImage} inserting={inserting} />
              ) : (
                <MediaLibrary pickerMode defaultBucket="article-images" onPick={(src, item) => {
                  setImage({ src, alt: item.altText ?? '', caption: item.caption ?? '', credit: item.credit ?? '' })
                }} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ImageDetails({ image, onChange, onInsert, inserting }: {
  image: ArticleImage
  onChange: (image: ArticleImage) => void
  onInsert: () => void
  inserting: boolean
}) {
  const fields = [
    ['alt', 'Alt text'],
    ['caption', 'Caption'],
    ['credit', 'Credit'],
    ['copyright', 'Copyright holder (© added automatically)'],
  ] as const

  return (
    <div style={{ display: 'grid', gap: '14px', minWidth: 0 }}>
      <figure style={{ margin: 0, minWidth: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.src} alt={image.alt || ''} style={{ width: '100%', height: '150px', objectFit: 'contain' }} />
        <ImageCaption meta={image} />
      </figure>
      {fields.map(([key, label]) => (
        <label key={key} style={{ fontFamily: 'var(--font-sans)', fontSize: '14px', color: 'var(--white)' }}>
          {label}
          <input
            value={image[key] ?? ''}
            disabled={inserting}
            onChange={e => onChange({ ...image, [key]: e.target.value })}
            style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '9px', color: 'var(--white)', background: 'var(--black)', border: '1px solid var(--border)', borderRadius: '6px' }}
          />
        </label>
      ))}
      <button type="button" className="btn btn-primary" disabled={inserting} onClick={onInsert}>
        {inserting ? 'Inserting…' : 'Insert image'}
      </button>
    </div>
  )
}

function ModeBtn({ active, icon: Icon, label, onClick }: { active: boolean; icon: typeof Sparkles; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '6px',
        padding: '5px 11px', borderRadius: '6px', cursor: 'pointer',
        border: '1px solid', borderColor: active ? 'var(--accent)' : 'var(--border)',
        background: active ? 'rgba(var(--accent-rgb),0.12)' : 'transparent',
        color: active ? 'var(--accent)' : 'rgba(var(--ink),0.65)',
        fontFamily: 'var(--font-mono)', fontSize: '11px',
        letterSpacing: '0.1em', textTransform: 'uppercase', transition: 'all 0.15s',
      }}
    >
      <Icon size={12} /> {label}
    </button>
  )
}
