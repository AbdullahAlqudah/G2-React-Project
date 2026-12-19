import test from 'node:test'
import assert from 'node:assert/strict'
import { jpegToPdf } from './certificatePdf.js'

test('PDF preserves binary JPEG stream and exact xref offsets', () => {
  const jpeg = Uint8Array.from([255, 216, 0, 255, 200, 128, 10, 255, 217])
  const bytes = jpegToPdf(jpeg, 1684, 1190)
  const pdf = Buffer.from(bytes)
  const text = pdf.toString('latin1')
  assert.ok(text.startsWith('%PDF-1.4\n'))
  assert.ok(text.includes('/MediaBox [0 0 842 595]'))
  assert.ok(text.includes('/Filter /DCTDecode /Length 9'))
  assert.notEqual(pdf.indexOf(Buffer.from(jpeg)), -1)
  const xref = Number(text.match(/startxref\n(\d+)\n/)[1])
  assert.equal(text.slice(xref, xref + 4), 'xref')
  const rows = text.slice(xref).split('\n')
  for (let id = 1; id <= 5; id++) {
    const offset = Number(rows[id + 2].slice(0, 10))
    assert.ok(text.slice(offset).startsWith(id + ' 0 obj\n'))
  }
  assert.ok(text.endsWith('%%EOF\n'))
})

test('invalid image or dimensions are rejected', () => {
  assert.throws(() => jpegToPdf(new Uint8Array([0, 0, 0, 0]), 20, 10), TypeError)
  assert.throws(() => jpegToPdf(new Uint8Array([255, 216, 255, 217]), 0, 20), TypeError)
})
