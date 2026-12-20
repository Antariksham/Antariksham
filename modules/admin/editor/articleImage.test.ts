import { test } from 'node:test'
import assert from 'node:assert/strict'
import { articleImageHtml } from './articleImage.ts'
import { imageCaption } from '../../articles/services/imageCaption.ts'

test('a copyright holder appears even without a caption, with exactly one symbol', () => {
  for (const value of ['इसरो', '  ©इसरो ', '© © इसरो']) {
    assert.deepEqual(imageCaption({ copyright: value }), { caption: '', attribution: '© इसरो' })
  }
  assert.deepEqual(imageCaption({ copyright: ' ©  ' }), { caption: '', attribution: '' })
  assert.deepEqual(imageCaption(null), { caption: '', attribution: '' })
})

test('preserves a distinct credit and never infers rights from a photo credit', () => {
  const meta = { caption: ' Saturn ', credit: ' A. Rao ' }
  assert.deepEqual(imageCaption(meta), { caption: 'Saturn', attribution: 'A. Rao' })
  assert.equal(imageCaption({ ...meta, copyright: 'Agency' }).attribution, 'A. Rao · © Agency')
  assert.equal(imageCaption({ ...meta, copyright: 'A. Rao' }).attribution, '© A. Rao')
})

test('existing captions and full notices do not repeat the same attribution', () => {
  const copyright = '© A. Rao / Agency. All rights reserved.'
  assert.equal(imageCaption({ credit: 'A. Rao (Agency)', copyright }).attribution, copyright)
  assert.equal(imageCaption({ caption: 'Saturn. Photo by A. Rao.', credit: 'A. Rao' }).attribution, '')
  assert.equal(imageCaption({ caption: 'Saturn © Agency', copyright: 'Agency' }).attribution, '')
})

test('inline images put the copyright after the description and preserve dimensions', () => {
  const markup = articleImageHtml({ src: '/moon.jpg', caption: 'चाँद', copyright: 'इसरो' }, { width: 600, height: 300 })
  assert.match(markup, /width="600" height="300"/)
  assert.ok(markup.includes('<figcaption>चाँद — <span class="credit">© इसरो</span></figcaption>'))
  assert.doesNotMatch(articleImageHtml({ src: '/moon.jpg' }, null), /figcaption|Add a caption/)
})

test('image attributes and attribution stay plain text when inserted as HTML', () => {
  const html = articleImageHtml({
    src: '/a.jpg?size=2&name="a"', alt: '"bird"', caption: '<strong>Stars</strong>',
    credit: 'A & B', copyright: '<Agency>',
  }, null)
  assert.ok(html.includes('size=2&amp;name=&quot;a&quot;'))
  assert.ok(html.includes('alt="&quot;bird&quot;"'))
  assert.ok(html.includes('&lt;strong&gt;Stars&lt;/strong&gt;'))
  assert.ok(html.includes('A &amp; B · © &lt;Agency&gt;'))
})
