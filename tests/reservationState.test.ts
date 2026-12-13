import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canClientCancelReservation,
  isPendingReservationForProperty
} from '../utils/reservationState.ts'

const now = Date.parse('2026-12-13T10:00:00.000Z')

test('only an unexpired pending request blocks another reservation for the same property', () => {
  const pending = {
    propertyId: '42',
    status: 'pending' as const,
    expiresAt: '2026-12-14T10:00:00.000Z'
  }
  assert.equal(isPendingReservationForProperty(pending, '42', now), true)
  assert.equal(isPendingReservationForProperty(pending, '43', now), false)
  assert.equal(isPendingReservationForProperty({ ...pending, expiresAt: '2026-12-13T09:00:00.000Z' }, '42', now), false)
  assert.equal(isPendingReservationForProperty({ ...pending, status: 'cancelled' }, '42', now), false)
})

test('clients may cancel pending and confirmed reservations only', () => {
  assert.equal(canClientCancelReservation('pending'), true)
  assert.equal(canClientCancelReservation('confirmed'), true)
  assert.equal(canClientCancelReservation('declined'), false)
  assert.equal(canClientCancelReservation('cancelled'), false)
  assert.equal(canClientCancelReservation('expired'), false)
})
