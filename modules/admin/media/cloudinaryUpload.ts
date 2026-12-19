// Only project fields used by the server action. The widget also returns
// progress strings, queue events and provider metadata that we don't store.
export function uploadedImage(info: unknown) {
  if (!info || typeof info !== 'object') return null
  const { public_id, secure_url, bytes, format, width, height, original_filename } =
    info as Record<string, unknown>
  if (typeof public_id !== 'string' || !public_id ||
      typeof secure_url !== 'string' || !secure_url.startsWith('https://') ||
      typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return null

  return {
    public_id, secure_url, bytes,
    format: typeof format === 'string' ? format : undefined,
    width: typeof width === 'number' ? width : undefined,
    height: typeof height === 'number' ? height : undefined,
    original_filename: typeof original_filename === 'string' ? original_filename : undefined,
  }
}

export async function requestUploadSignature(paramsToSign: Record<string, string>, send = fetch): Promise<string> {
  const response = await send('/api/admin/cloudinary/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paramsToSign }),
  })
  if (!response.ok) throw new Error('Upload signing failed')
  const data = await response.json()
  if (typeof data?.signature !== 'string' || !data.signature) throw new Error('Missing upload signature')
  return data.signature
}
