import { revalidatePath, revalidateTag } from 'next/cache'
import { NextResponse } from 'next/server'
import { getAdminUser } from '@/modules/admin/services/getAdminUser'
import { GuideConflict, writeAdminGuide } from '@/modules/admin/services/adminMissionGuides'
import { GuideError } from '@/modules/missions/services/guideContent'

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

export async function POST(request: Request) {
  const admin = await getAdminUser()
  if (!admin) return fail('Sign in as an active admin.', 403)
  if (request.headers.get('sec-fetch-site') === 'cross-site'
      || request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return fail('Send a same-site JSON request.', 400)
  }
  const text = await request.text()
  if (text.length > 64000) return fail('Guide is too large.', 413)
  try {
    const input = JSON.parse(text)
    if (!input || typeof input !== 'object') return fail('Invalid request.', 400)
    const rows = await writeAdminGuide(input, admin.id)
    if (['import', 'publish', 'unpublish'].includes(input.action)) {
      revalidateTag('mission-guides')
      revalidatePath('/')
      revalidatePath('/sitemap.xml')
      revalidatePath('/explore/topics/[slug]', 'page')
    }
    return NextResponse.json({ rows }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof GuideConflict) return fail('This URL already exists or another editor saved a newer revision. Reload before editing.', 409)
    if (e instanceof GuideError) return fail(e.message, 400)
    if (e instanceof SyntaxError) return fail('Invalid JSON.', 400)
    return fail('Unable to update guides. Check database availability and try again.', 503)
  }
}
