import { NextResponse } from 'next/server'
import { signCloudinaryUpload } from '@/actions/cloudinary-media'

// The Cloudinary widget posts { paramsToSign } and expects { signature }.
// signCloudinaryUpload checks admin access before signing.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const paramsToSign = body?.paramsToSign ?? {}

  const result = await signCloudinaryUpload(paramsToSign)
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 401 })
  }
  return NextResponse.json({ signature: result.signature })
}
