import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages } from '~/utils/api'
import { isPendingReservationForProperty, type ReservationStatus } from '~/utils/reservationState'

export interface ClientReservation {
  id: string
  propertyId: string
  property: string
  status: ReservationStatus
  note: string
  expiresAt: string
  createdAt: string
}

interface ApiReservation {
  id: number
  propertyId: number
  status: ReservationStatus
  note?: string | null
  expiresAt: string
  createdAt: string
  property?: { id: number; title: string }
}

const mapReservation = (reservation: ApiReservation): ClientReservation => ({
  id: String(reservation.id),
  propertyId: String(reservation.propertyId),
  property: reservation.property?.title
    || usePropertyStore().items.find(item => item.id === String(reservation.propertyId))?.title
    || 'Property reservation',
  status: reservation.status,
  note: reservation.note || '',
  expiresAt: reservation.expiresAt,
  createdAt: reservation.createdAt
})

export const useReservationStore = defineStore('reservations', {
  state: () => ({
    items: [] as ClientReservation[],
    loaded: false,
    loading: false,
    error: ''
  }),
  getters: {
    hasPendingForProperty: state => (propertyId: string) =>
      state.items.some(reservation => isPendingReservationForProperty(reservation, propertyId))
  },
  actions: {
    async load(token: string, force = false) {
      if (!token || import.meta.server || this.loading || (this.loaded && !force)) return
      this.loading = true
      this.error = ''
      try {
        const reservations = await apiRequestAllPages<ApiReservation>(
          page => `/reservations?limit=50&page=${page}`,
          { token },
          50
        )
        this.items = reservations.map(mapReservation)
        this.loaded = true
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Your reservation requests could not be loaded.'
      } finally {
        this.loading = false
      }
    },
    async request(propertyId: string, token: string) {
      if (!/^\d+$/.test(propertyId)) throw new Error('This property does not have a valid API ID.')
      if (!token) throw new Error('Sign in to request a reservation.')
      const reservation = await apiRequest<ApiReservation>(
        `/properties/${encodeURIComponent(propertyId)}/reservations`,
        { method: 'POST', token, body: {} }
      )
      const mapped = mapReservation(reservation)
      this.items = [mapped, ...this.items.filter(item => item.id !== mapped.id)]
      this.error = ''
      return mapped
    },
    async cancel(id: string, token: string) {
      const reservation = await apiRequest<ApiReservation>(`/reservations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        token,
        body: { status: 'cancelled' }
      })
      const mapped = mapReservation(reservation)
      this.replace(mapped)
      return mapped
    },
    replace(reservation: ClientReservation) {
      const index = this.items.findIndex(item => item.id === reservation.id)
      if (index >= 0) this.items.splice(index, 1, reservation)
      else this.items.unshift(reservation)
    },
    clear() {
      this.items = []
      this.loaded = false
      this.loading = false
      this.error = ''
    }
  }
})
