import { fetchApods } from '@/modules/nasa/services/apodFeed'
import { supabaseAdmin } from '@/lib/supabase'
import { NextResponse } from 'next/server'

async function syncAPOD() {
  try {
    const [apod] = await fetchApods(undefined, true)
    if (!apod) throw new Error('No APOD available')

    const db = supabaseAdmin()
    const { error } = await db
      .from('live_data')
      .upsert({
        key:        'apod_today',
        value:      apod,
        synced_at:  new Date().toISOString(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }, { onConflict: 'key' })

    if (error) throw error

    return NextResponse.json({
      success: true,
      title:   apod.title,
      date:    apod.date,
      media:   apod.media_type,
    })

  } catch (err: any) {
    console.error('APOD sync error:', err)
    return NextResponse.json(
      { error: err.message || 'Sync failed' },
      { status: 500 }
    )
  }
}

// POST /api/sync/apod — protected by header secret
export async function POST(req: Request) {
  const secret = req.headers.get('x-cron-secret')
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return syncAPOD()
}

// GET /api/sync/apod?secret=xxx — trigger sync via browser
// GET /api/sync/apod — returns cached APOD
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const secret = searchParams.get('secret')

  if (secret && secret === process.env.CRON_SECRET) {
    return syncAPOD()
  }

  // No secret — return cached APOD from Supabase
  const db = supabaseAdmin()
  const { data, error } = await db
    .from('live_data')
    .select('value, synced_at')
    .eq('key', 'apod_today')
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'No APOD cached yet. Trigger a sync first.' }, { status: 404 })
  }

  return NextResponse.json({
    apod:      data.value,
    synced_at: data.synced_at,
  })
}
