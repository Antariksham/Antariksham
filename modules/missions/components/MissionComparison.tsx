'use client'

import { recordAction } from '../analytics/MissionBeacon'
import { useEffect, useRef } from 'react'
import { Check, Columns2, Plus, X } from 'lucide-react'
import { ComparisonTable } from './ComparisonTable'
import { MAX_COMPARE, type ExplorerCard } from '../services/explorerQuery'
import { comparisonDetails } from '../services/missionShare'
import { MissionShare } from './MissionShare'
import { ShareLink } from './ExplorerToolbar'
import css from './Explorer.module.css'

export function CompareButton({ card, selected, toggle }: {
  card: ExplorerCard
  selected: ExplorerCard[]
  toggle: (card: ExplorerCard) => void
}) {
  const picked = selected.some(m => m.id === card.id)
  const full = !picked && selected.length >= MAX_COMPARE
  return (
    <button className={css.pick} aria-label={`Compare ${card.name}`} aria-pressed={picked} disabled={full}
      title={full ? 'Remove a selection to compare another mission' : undefined} onClick={() => toggle(card)}>
      {picked ? <Check size={14} /> : <Plus size={14} />} {picked ? 'Selected' : 'Compare'}
    </button>
  )
}

export function MissionComparison({ selected, open, setOpen, toggle, clear }: {
  selected: ExplorerCard[]
  open: boolean
  setOpen: (value: boolean) => void
  toggle: (card: ExplorerCard) => void
  clear: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    node.showModal()
    const timer = setTimeout(() => recordAction('compare'), 0)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      clearTimeout(timer)
      node.close()
      document.body.style.overflow = overflow
    }
  }, [open])
  if (!selected.length) return null
  const share = comparisonDetails(selected)
  return (
    <>
      <aside className={css.tray} aria-label="Comparison selections">
        <div className={css.chips}>
          {selected.map(card => <button key={card.id} onClick={() => toggle(card)} aria-label={`Remove ${card.name}`}>
            <span>{card.name}</span><X size={14} />
          </button>)}
        </div>
        <div className={css.actions}>
          <button className={css.link} onClick={clear}>Clear</button>
          <button className="btn btn-primary" disabled={selected.length < 2} onClick={() => setOpen(true)}>
            <Columns2 size={16} /> {selected.length < 2 ? 'Select one more' : `Compare (${selected.length}/${MAX_COMPARE})`}
          </button>
        </div>
      </aside>
      <dialog ref={dialog} className={css.dialog} aria-labelledby="compare-title"
        onCancel={event => { event.preventDefault(); setOpen(false) }}>
        <div className={css.dialogHead}>
          <h2 id="compare-title">Compare missions</h2>
          <ShareLink comparison={share.path} />
          <MissionShare label="Share comparison" {...share} />
          <button aria-label="Close comparison" onClick={() => setOpen(false)}><X size={21} /></button>
        </div>
        <ComparisonTable selected={selected} />
      </dialog>
    </>
  )
}
