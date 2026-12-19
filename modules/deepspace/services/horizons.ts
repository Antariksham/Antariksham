// IAU definition of the astronomical unit and vacuum speed of light.
export const AU_KM = 149_597_870.7
const LIGHT_KM_S = 299_792.458
const DAY_SECONDS = 86_400

export function lightHours(earthAU: number) {
  return earthAU * AU_KM / LIGHT_KM_S / 3600
}

interface State {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
}

export function measurements(probe: State, earth: State) {
  const distanceFromEarth = Math.hypot(probe.x - earth.x, probe.y - earth.y, probe.z - earth.z)
  return {
    distanceFromEarth,
    distanceFromSun: Math.hypot(probe.x, probe.y, probe.z),
    velocity: Math.hypot(probe.vx, probe.vy, probe.vz) * AU_KM / DAY_SECONDS,
    // Geometric one-way light time. The endpoints are held at the same epoch.
    signalDelay: lightHours(distanceFromEarth),
  }
}

// One UT Julian date, one Sun-centred geometric state per target. Requesting
// a single epoch prevents mixing position and velocity from different rows.
export function vectorUrl(id: string, jd: number) {
  const params = new URLSearchParams({
    format: 'json', COMMAND: "'" + id + "'", CENTER: "'500@10'",
    TLIST: "'" + jd + "'", TLIST_TYPE: "'JD'", TIME_TYPE: "'UT'",
    MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", VEC_CORR: "'NONE'",
    REF_PLANE: "'ECLIPTIC'", OUT_UNITS: "'AU-D'", VEC_TABLE: "'2'",
    CSV_FORMAT: "'YES'", OBJ_DATA: "'NO'",
  })
  return 'https://ssd.jpl.nasa.gov/api/horizons.api?' + params
}

export function parseVector(result: unknown, jd: number): State | null {
  if (typeof result !== 'string' || !/Output units\s*:\s*AU-D\b/i.test(result)) return null
  const row = result.match(/\$\$SOE([\s\S]*?)\$\$EOE/)?.[1].trim()
  if (!row || /[\r\n]/.test(row)) return null

  // Julian date, calendar date, X, Y, Z, VX, VY, VZ (optional trailing comma).
  const fields = row.replace(/,$/, '').split(',').map(value => value.trim())
  if (fields.length !== 8 || fields.some(value => !value)) return null
  const epoch = Number(fields[0])
  if (!Number.isFinite(epoch) || Math.abs(epoch - jd) * DAY_SECONDS > 0.01) return null
  const values = fields.slice(2).map(Number)
  if (!values.every(Number.isFinite)) return null
  const [x, y, z, vx, vy, vz] = values
  if (!Math.hypot(x, y, z) || !Number.isFinite(Math.hypot(...values) * AU_KM)) return null
  return { x, y, z, vx, vy, vz }
}

export async function fetchVector(id: string, jd: number, signal: AbortSignal, request = fetch) {
  try {
    const res = await request(vectorUrl(id, jd), {
      cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.error ? null : parseVector(data.result, jd)
  } catch {
    return null
  }
}
