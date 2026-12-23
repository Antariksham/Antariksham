import { ArrowUpRight } from 'lucide-react'
import type { ExplorerCard } from '../services/explorerQuery'
import { REVIEW_LABELS } from '../services/missionReview'
import { statusMeta, typeLabel } from '../services/missionClassification'
import { launchSuccessMeta } from '../services/missionLaunch'
import css from './Explorer.module.css'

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

export function ComparisonTable({ selected }: { selected: ExplorerCard[] }) {
  return (
    <div className={css.tableWrap} role="region" aria-label="Mission comparison table" tabIndex={0}>
      <table>
        <thead><tr><th scope="col">Mission</th>{selected.map(m => (
          <th key={m.id} scope="col"><a data-mission-action="profile" href={`/mission/${m.slug}`}>{m.name} <ArrowUpRight size={15}/></a></th>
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
  )
}
