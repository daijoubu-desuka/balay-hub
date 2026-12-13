export type ReservationStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'expired'

export interface ReservationState {
  propertyId: string
  status: ReservationStatus
  expiresAt: string
}

export function isPendingReservationForProperty(
  reservation: ReservationState,
  propertyId: string,
  now = Date.now()
): boolean {
  if (reservation.propertyId !== propertyId || reservation.status !== 'pending') return false
  const expiry = Date.parse(reservation.expiresAt)
  return !Number.isFinite(expiry) || expiry > now
}

export function canClientCancelReservation(status: ReservationStatus): boolean {
  return status === 'pending' || status === 'confirmed'
}
