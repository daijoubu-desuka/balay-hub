import assert from 'node:assert/strict'
import test from 'node:test'
import { splitProfileName } from '../utils/profileName.ts'

test('splits a multi-part full name using the final word as last name', () => {
  assert.deepEqual(splitProfileName('  Juan  Dela Cruz  '), {
    firstName: 'Juan Dela',
    lastName: 'Cruz'
  })
})

test('requires a first and last name', () => {
  assert.equal(splitProfileName('Madonna'), null)
  assert.equal(splitProfileName('   '), null)
})
