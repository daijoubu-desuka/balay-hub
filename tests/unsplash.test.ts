import assert from 'node:assert/strict'
import test from 'node:test'
import { unsplashSrcset } from '../utils/unsplash.ts'

test('returns no srcset for missing or non-Unsplash image URLs', () => {
  assert.equal(unsplashSrcset(undefined, [320, 640]), undefined)
  assert.equal(unsplashSrcset(null, [320, 640]), undefined)
  assert.equal(unsplashSrcset('/images/home.jpg', [320, 640]), undefined)
})

test('builds responsive candidates for Unsplash images', () => {
  const srcset = unsplashSrcset('https://images.unsplash.com/photo-1?q=80', [320, 640])
  assert.equal(srcset, 'https://images.unsplash.com/photo-1?q=60&w=320 320w, https://images.unsplash.com/photo-1?q=60&w=640 640w')
})
