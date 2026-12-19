const AU_KM = 149_597_870.7

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

export function readIssSpeed(payload: unknown) {
  if (!isRecord(payload) || !isRecord(payload.position)) return null
  const speed = payload.position.velocity
  return positive(speed) ? `${Math.round(speed).toLocaleString('en-US')} km/h` : null
}

export function readProbeStatus(payload: unknown) {
  if (!isRecord(payload) || !Array.isArray(payload.probes)) return null
  const probes = payload.probes.filter(isRecord)
    .filter(p => typeof p.id === 'string' && p.id.trim())
  if (!probes.length) return null

  const count = `${probes.length} ${probes.length === 1 ? 'Probe' : 'Probes'}`
  const voyager = probes.find(p => p.id === 'voyager-1')
  if (!voyager || !positive(voyager.distanceFromSun)) return { count, voyager: null }

  // Horizons supplies solar distance in AU. The API can also return static
  // fallback values for individual probes in an otherwise successful response.
  const distance = (voyager.distanceFromSun * AU_KM / 1e9).toFixed(1)
  const speed = positive(voyager.velocity) ? ` · ${voyager.velocity.toFixed(1)} km/s` : ''
  return {
    count,
    voyager: {
      value: `${distance} billion km`,
      sub: voyager.liveData === true ? `From Sun${speed}` : 'From Sun · Estimate',
    },
  }
}
