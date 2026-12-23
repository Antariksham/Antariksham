import { redirect } from 'next/navigation'
import { getAdminUser } from '@/modules/admin/services/getAdminUser'
import { listAdminGuides, missingImports } from '@/modules/admin/services/adminMissionGuides'
import { guideOptions } from '@/modules/admin/services/guideWorkflow'
import { getMissionCatalogue } from '@/modules/missions/services/getMissionCatalogue'
import { MissionGuideLibrary } from '@/modules/admin/components/MissionGuideLibrary'

export const metadata = { title: 'Mission guides' }

export default async function MissionGuidesAdmin() {
  if (!await getAdminUser()) redirect('/admin/login')
  const [rows, catalogue] = await Promise.all([listAdminGuides().catch(() => null), getMissionCatalogue()])
  if (!rows) return <section role="alert">
    <h1>Mission guides unavailable</h1>
    <p>Check that the mission_guides migration has run and the server can access the table.</p>
  </section>
  if (!catalogue) return <p role="alert">The mission catalogue is unavailable. Please reload to try again.</p>
  return <MissionGuideLibrary initial={rows} options={guideOptions(catalogue.entries)} missing={missingImports(rows)} />
}
