import assert from 'node:assert/strict'
import test from 'node:test'
import { buildRegistrationPayload } from '../utils/registrationPayload.ts'

test('builds multipart registration data with verification files and scalar fields', () => {
  const idPhoto = new File(['id image'], 'id-front.png', { type: 'image/png' })
  const body = buildRegistrationPayload({
    role: 'client',
    idType: 'PhilSys National ID',
    idNumber: '123456789',
    idConsent: true
  }, { idPhoto })

  assert.equal(body.get('role'), 'client')
  assert.equal(body.get('idType'), 'PhilSys National ID')
  assert.equal(body.get('idNumber'), '123456789')
  assert.equal(body.get('idConsent'), 'true')
  assert.equal(body.get('idPhoto'), idPhoto)
})
