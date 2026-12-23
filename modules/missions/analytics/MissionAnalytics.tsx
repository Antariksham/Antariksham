import { collectionEnabled } from '@/modules/missions/analytics/collection'
import { MissionBeacon } from './MissionBeacon'

export function MissionAnalytics({ path }: { path: string }) {
  if (!collectionEnabled()) return null
  return <MissionBeacon path={path} />
}
