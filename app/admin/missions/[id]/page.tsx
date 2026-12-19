import Link                                          from 'next/link'
import { notFound }                                  from 'next/navigation'
import { getAdminMissionById, getAgencyOptions }     from '@/modules/admin/services/adminMissions'
import { MissionForm }                               from '@/modules/admin/components/MissionForm'
import { statusMeta }                                from '@/modules/missions/services/missionClassification'
import { ChevronLeft, Globe }                        from 'lucide-react'

export const revalidate = 0

export default async function EditMissionPage({ params }: { params: Promise<{ id: string }> }) {
  const [mission, agencies] = await Promise.all([
    getAdminMissionById((await params).id),
    getAgencyOptions(),
  ])

  if (!mission) notFound()

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '32px', paddingBottom: '24px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Link
            href="/admin/missions"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '6px', border: '1px solid var(--border)', color: 'rgba(var(--ink),0.85)', textDecoration: 'none', flexShrink: 0 }}
            title="Back to Missions"
          >
            <ChevronLeft size={16} />
          </Link>
          <div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--accent)', display: 'block', marginBottom: '4px' }}>
              Edit Mission
            </span>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '22px', fontWeight: 300, color: 'var(--white)', margin: 0 }}>
              {mission.name}
            </h1>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
          {(() => { const m = statusMeta(mission.classification.status); return (
          <span style={{
            fontFamily: 'var(--font-mono)', fontSize: '13px', letterSpacing: '0.15em', textTransform: 'uppercase',
            padding: '4px 10px', borderRadius: '4px',
            color: m.color,
            border: `1px solid ${m.color}`,
            background: 'rgba(var(--ink),0.03)',
          }}>
            {m.label}
          </span>
          )})()}
          <a
            href={`/mission/${mission.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontFamily: 'var(--font-mono)', fontSize: '13px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent)', textDecoration: 'none', padding: '5px 12px', border: '1px solid rgba(79,142,247,0.3)', borderRadius: '5px' }}
          >
            <Globe size={11} /> View Live
          </a>
        </div>
      </div>

      <MissionForm mode="edit" mission={mission} agencies={agencies} />
    </div>
  )
}
