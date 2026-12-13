import assert from 'node:assert/strict'
import test from 'node:test'
import {
  detectPropertyImageMime,
  validatePropertyImageFile
} from '../utils/propertyImageValidation.ts'

test('detects supported JPEG, PNG, and WebP signatures', () => {
  assert.equal(detectPropertyImageMime(Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg')
  assert.equal(detectPropertyImageMime(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png')
  assert.equal(detectPropertyImageMime(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), 'image/webp')
  assert.equal(detectPropertyImageMime(Uint8Array.from([0x74, 0x65, 0x78, 0x74])), null)
})

test('rejects spoofed image MIME types and files above 5 MB', async () => {
  const renamedText = new Blob(['not an image'], { type: 'image/jpeg' })
  assert.match(await validatePropertyImageFile(renamedText) || '', /not a valid image/i)

  const tooLarge = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' })
  assert.match(await validatePropertyImageFile(tooLarge) || '', /5 MB/i)
})
