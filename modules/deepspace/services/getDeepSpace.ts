import type { DeepSpaceProbe } from '@/types/api'
import { fetchVector, lightHours, measurements } from './horizons.ts'

// One registry for server rendering and API failures. The legacy values are
// rough May 2026 references, never current Horizons observations.
const REFERENCE_DATE = '2026-05-25T00:00:00.000Z'
const PROBES = [
  {
    id:           'voyager-1',
    name:         'Voyager 1',
    spkid:        '-31',
    agency:       'NASA',
    launchDate:   '1977-09-05',
    targetBody:   'Interstellar Space',
    missionPhase: 'Interstellar Mission',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   172.6,
      distanceFromEarth: 172.5,
      velocity:          17.0,
    },
  },
  {
    id:           'voyager-2',
    name:         'Voyager 2',
    spkid:        '-32',
    agency:       'NASA',
    launchDate:   '1977-08-20',
    targetBody:   'Interstellar Space',
    missionPhase: 'Interstellar Mission',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   143.1,
      distanceFromEarth: 143.0,
      velocity:          15.4,
    },
  },
  {
    id:           'parker-solar-probe',
    name:         'Parker Solar Probe',
    spkid:        '-96',
    agency:       'NASA',
    launchDate:   '2018-08-12',
    targetBody:   'Sun',
    missionPhase: 'Solar Encounter',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   0.35,
      distanceFromEarth: 0.65,
      velocity:          120.0,
    },
  },
  {
    id:           'europa-clipper',
    name:         'Europa Clipper',
    spkid:        '-159',
    agency:       'NASA',
    launchDate:   '2024-10-14',
    targetBody:   'Europa (Jupiter Moon)',
    missionPhase: 'Cruise Phase',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   1.2,
      distanceFromEarth: 0.8,
      velocity:          28.0,
    },
  },
  {
    id:           'lucy',
    name:         'Lucy',
    spkid:        '-49',
    agency:       'NASA',
    launchDate:   '2021-10-16',
    targetBody:   'Trojan Asteroids',
    missionPhase: 'Cruise Phase',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   4.1,
      distanceFromEarth: 3.6,
      velocity:          14.2,
    },
  },
  {
    id:           'new-horizons',
    name:         'New Horizons',
    spkid:        '-98',
    agency:       'NASA',
    launchDate:   '2006-01-19',
    targetBody:   'Kuiper Belt',
    missionPhase: 'Extended Mission — Kuiper Belt',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   61.5,
      distanceFromEarth: 60.8,
      velocity:          13.9,
    },
  },
  {
    id:           'juice',
    name:         'JUICE',
    spkid:        '-28',
    agency:       'ESA',
    launchDate:   '2023-04-14',
    targetBody:   'Jupiter (Ganymede)',
    missionPhase: 'Cruise Phase',
    communicationStatus: 'nominal' as const,
    fallback: {
      distanceFromSun:   1.6,
      distanceFromEarth: 1.1,
      velocity:          20.0,
    },
  },
]

function reference({ spkid, fallback, ...probe }: typeof PROBES[number]): DeepSpaceProbe {
  return {
    ...probe, ...fallback, signalDelay: lightHours(fallback.distanceFromEarth),
    liveData: false, lastUpdated: REFERENCE_DATE,
  }
}

export function getDeepSpaceProbes() {
  return { probes: PROBES.map(reference), updatedAt: REFERENCE_DATE }
}

// JPL asks clients to send one request at a time. Reuse Earth's vector for
// every spacecraft and bound the batch so the homepage can still render.
export async function loadDeepSpace(now = Date.now(), request = fetch) {
  const epoch = Math.floor(now / 60_000) * 60_000
  const jd = epoch / 86_400_000 + 2440587.5
  const timestamp = new Date(epoch).toISOString()
  const signal = AbortSignal.timeout(12_000)
  const earth = await fetchVector('399', jd, signal, request)
  if (!earth) return getDeepSpaceProbes().probes

  const probes: DeepSpaceProbe[] = []
  for (const entry of PROBES) {
    const probe = reference(entry)
    if (!signal.aborted) {
      await new Promise(resolve => setTimeout(resolve, 150))
      const state = await fetchVector(entry.spkid, jd, signal, request)
      if (state) {
        probes.push({ ...probe, ...measurements(state, earth), liveData: true, lastUpdated: timestamp })
        continue
      }
    }
    probes.push(probe)
  }
  return probes
}
