import test from 'node:test'
import assert from 'node:assert/strict'
import { requestUploadSignature, uploadedImage } from './cloudinaryUpload.ts'

test('the widget sends only its upload parameters to the admin signing route', async () => {
  const params = { timestamp: '123', folder: 'cosmos' }
  const result = await requestUploadSignature(params, async (url, init) => {
    assert.equal(url, '/api/admin/cloudinary/sign')
    assert.equal(init?.method, 'POST')
    assert.equal(new Headers(init?.headers).get('Content-Type'), 'application/json')
    assert.deepEqual(JSON.parse(String(init?.body)), { paramsToSign: params })
    return Response.json({ signature: 'test-signature' })
  })
  assert.equal(result, 'test-signature')
})

test('failed or incomplete signing responses never authorize an upload', async () => {
  for (const response of [
    Response.json({ signature: 'invalid' }, { status: 401 }),
    Response.json({ error: 'Not configured' }),
    Response.json({ signature: '' }),
    new Response('Unavailable'),
  ]) {
    await assert.rejects(requestUploadSignature({}, async () => response))
  }
})

const image = {
  public_id: 'cosmos/test', secure_url: 'https://example.org/test.png', bytes: 1234,
  format: 'png', width: 300, height: 200, original_filename: 'Lunar eclipse',
}

test('only image fields needed by the media library reach the server action', () => {
  assert.deepEqual(uploadedImage({ ...image, metadata: { extra: true }, signature: 'unused' }), image)
})

test('progress events and incomplete image details cannot create a media row', () => {
  for (const info of [
    'progress', null, {}, { ...image, public_id: '' }, { ...image, bytes: -1 },
    { ...image, secure_url: 'http://example.org/test.png' }, { ...image, bytes: undefined },
  ]) assert.equal(uploadedImage(info), null)
})
