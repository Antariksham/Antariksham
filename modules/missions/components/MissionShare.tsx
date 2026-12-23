'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { Check, Copy, Download, Facebook, Linkedin, Mail, MessageCircle, Send, Share2, X } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { buildShareTargets } from '@/modules/articles/reader/shareLinks'
import { cardPath, type ShareDetails, type ShareFormat } from '../services/missionShare'
import css from './MissionShare.module.css'

const targets = {
  whatsapp: ['WhatsApp', MessageCircle], telegram: ['Telegram', Send],
  linkedin: ['LinkedIn', Linkedin], facebook: ['Facebook', Facebook],
  x: ['X', null], email: ['Email', Mail],
} as const
type Props = ShareDetails & { label: 'Share mission' | 'Share guide' | 'Share comparison' }

export function MissionShare(props: Props) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={props.label} className={css.trigger} onClick={() => setOpen(true)}>
      <Share2 size={16} aria-hidden />Share
    </button>
    {open && createPortal(<ShareDialog {...props} dismiss={() => setOpen(false)} />, document.body)}
  </>
}

function ShareDialog({ title, path, label, dismiss }: Props & { dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [format, setFormat] = useState<ShareFormat>('landscape')
  const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle')
  const [nativeFailed, setNativeFailed] = useState(false)
  const [preview, setPreview] = useState<{ src: string; url: string } | null>(null)
  const story = format === 'story'
  const url = siteConfig.url + path
  const src = cardPath(path, format)
  const file = path.startsWith('/missions?') ? 'comparison' : path.split('/').pop()
  const links = buildShareTargets({ title, url })
  const image = preview?.src === src ? preview.url : undefined

  // A download must use exactly the public snapshot that the reader saw.
  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined
    async function load() {
      try {
        const response = await fetch(src, { signal: controller.signal })
        if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png')) throw new Error()
        const png = await response.blob()
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(png)
        setPreview({ src, url: objectUrl })
      } catch {
        if (!controller.signal.aborted) setPreview({ src, url: '' })
      }
    }
    void load()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src])
  useEffect(() => {
    if (copy !== 'done') return
    const timer = setTimeout(() => setCopy('idle'), 2200)
    return () => clearTimeout(timer)
  }, [copy])
  useLayoutEffect(() => {
    const element = dialog.current!
    const previous = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previous
    }
  }, [])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopy('done')
    } catch { setCopy('manual') }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url })
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setNativeFailed(true)
    }
  }

  return <dialog ref={dialog} aria-labelledby="mission-share-title" className={css.dialog}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); dismiss() }}
    onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
    <div className={css.sheet}>
      <div className={css.header}>
        <h2 id="mission-share-title">{label}</h2>
        <button type="button" aria-label="Close sharing" onClick={dismiss}><X size={19} /></button>
      </div>
      <div className={css.columns}>
        <div className={css.art}>
          <div role="group" aria-label="Image format" className={css.formats}>
            {(['landscape', 'story'] as const).map(value =>
              <button key={value} aria-pressed={format === value} onClick={() => {
                if (format !== value) { setPreview(null); setFormat(value) }
              }}>{value === 'story' ? 'Story' : 'Landscape'}</button>
            )}
          </div>
          <div className={css.preview} aria-busy={image === undefined}>
            {image === undefined && <span role="status">Preparing image…</span>}
            {image && <Image unoptimized key={src} src={image} width={story ? 1080 : 1200} height={story ? 1920 : 630}
              alt={'Share card for ' + title} onError={() => setPreview({ src, url: '' })} />}
            {image === '' && <span role="status">Image unavailable. You can still share the link.</span>}
          </div>
          <div className={css.export}>
            {image && <a href={image} download={'antariksham-' + file + '-' + format + '.png'}>
              <Download size={16} /> Download PNG
            </a>}
            <span>{story ? '1080 × 1920' : '1200 × 630'}</span>
          </div>
        </div>
        <div className={css.options}>
          <h3>{title}</h3>
          <div className={css.quick}>
            <button onClick={copyLink} aria-live="polite">
              {copy === 'done' ? <><Check size={16} />Copied</> : <><Copy size={16} />Copy link</>}
            </button>
            {typeof navigator.share === 'function' && !nativeFailed && <button onClick={nativeShare}><Share2 size={16} />Share via device</button>}
          </div>
          {(copy === 'manual' || nativeFailed) && <label className={css.manual}>Select and copy this link
            <input readOnly autoFocus value={url} onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()} />
          </label>}
          <div className={css.networks}>
            {links.map(({ key, label: name, href }) => {
              const [text, Icon] = targets[key]
              return <a key={key} href={href} aria-label={name} target={key === 'email' ? undefined : '_blank'}
                rel="noopener noreferrer">{Icon ? <Icon size={17} /> : <span className={css.x} aria-hidden>𝕏</span>}{text}</a>
            })}
          </div>
          {image && <p>Scan the QR code on the image to open this page.</p>}
        </div>
      </div>
    </div>
  </dialog>
}
