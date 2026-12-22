'use client'

import { useEffect, useRef } from 'react'
import { ArrowUpRight, Check, Columns2, Plus, X } from 'lucide-react'
import { REVIEW_LABELS } from '../services/missionReview'
import { statusMeta, typeLabel } from '../services/missionClassification'
import { launchSuccessMeta } from '../services/missionLaunch'
import { MAX_COMPARE, type ExplorerCard } from '../services/explorerQuery'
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

const fields: [string, (m: ExplorerCard) => string][] = [
  ['Lead agency', m => m.agency?.name || m.agency?.shortName || ''],
  ['Status', m => statusMeta(m.status).label],
  ['Destinations', m => m.destinations.join(', ')],
  ['Mission types', m => m.types.map(typeLabel).join(', ')],
  ['Launch', m => m.launchLabel || ''],
  ['Launch outcome', m => m.outcome === 'unknown' ? '' : launchSuccessMeta(m.outcome).label],
  ['Overview', m => m.description],
  ['Objective', m => m.objective],
  ['Spacecraft', m => m.specs.spacecraftName],
  ['Launch vehicle', m => m.specs.launchVehicle],
  ['Dimensions', m => m.specs.dimensions],
  ['Propulsion', m => m.specs.propulsion],
  ['Launch mass', m => m.specs.launchMass],
  ['Payload mass', m => m.specs.payloadMass],
  ['Instruments', m => m.specs.instruments.join(', ')],
  ['Power source', m => m.specs.powerSource],
  ['Mission duration', m => m.specs.missionDuration],
  ['Budget', m => m.specs.budget],
  ['Programme', m => m.specs.program],
  ['Editorial review', m => [REVIEW_LABELS[m.review], m.reviewedOn].filter(Boolean).join(' · ')],
]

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
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = overflow
    }
  }, [open])
  if (!selected.length) return null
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
          <ShareLink comparison />
          <button aria-label="Close comparison" onClick={() => setOpen(false)}><X size={21} /></button>
        </div>
        <div className={css.tableWrap} role="region" aria-label="Mission comparison table" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">Mission</th>{selected.map(m => (
              <th key={m.id} scope="col"><a href={`/mission/${m.slug}`}>{m.name} <ArrowUpRight size={15}/></a></th>
            ))}</tr></thead>
            <tbody>
              {fields.map(([label, get]) => selected.some(get) && (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {selected.map(m => <td key={m.id}>{get(m) || <span aria-label="Not listed">—</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </>
  )
}
