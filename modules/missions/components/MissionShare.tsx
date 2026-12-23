'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { Share2, X } from 'lucide-react'
import type { ShareDetails } from '../services/missionShare'
import css from './MissionShare.module.css'

const ShareOptions = dynamic(() => import('./MissionShareOptions'), {
  ssr: false,
  loading: () => <p role="status" className={css.art}>Loading sharing options…</p>,
})

type ShareProps = ShareDetails & { label: 'Share mission' | 'Share guide' | 'Share comparison' }

export function MissionShare(props: ShareProps) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" data-mission-action="share" aria-haspopup="dialog" aria-label={props.label} className={css.trigger} onClick={() => setOpen(true)}>
      <Share2 size={16} aria-hidden />Share
    </button>
    {open && createPortal(<ShareDialog {...props} dismiss={() => setOpen(false)} />, document.body)}
  </>
}

// Open the native dialog immediately, even on a slow connection. Focus and
// Escape work before the optional image and sharing tools have downloaded.
function ShareDialog({ title, path, label, dismiss }: ShareProps & { dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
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

  return <dialog ref={dialog} aria-labelledby="mission-share-title" className={css.dialog}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); dismiss() }}
    onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
    <div className={css.sheet}>
      <div className={css.header}>
        <h2 id="mission-share-title">{label}</h2>
        <button type="button" aria-label="Close sharing" onClick={dismiss}><X size={19} /></button>
      </div>
      <ShareOptions title={title} path={path} />
    </div>
  </dialog>
}
