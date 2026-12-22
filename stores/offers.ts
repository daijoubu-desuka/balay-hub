import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages } from '~/utils/api'

export type OfferStatus = 'Pending' | 'Countered' | 'Accepted' | 'Declined' | 'Withdrawn'

export interface ClientOffer {
  id: string
  propertyId: string
  property: string
  listing: 'sale' | 'rent' | 'unknown'
  askingPrice: number
  offeredAmount: number
  clientId: string
  buyer: string
  buyerPhone: string
  agent: string
  message: string
  status: OfferStatus
  counterAmount?: number
  submittedAt: string
}

interface ApiOffer {
  id: number
  propertyId: number
  property: { id: number; title: string; price: number; agentId: number; agentName: string }
  buyerId: number
  buyer: { id: number; name: string; phone?: string | null }
  offeredAmount: number
  counterAmount?: number | null
  terms?: string | null
  depositNote?: string | null
  status: 'pending' | 'countered' | 'accepted' | 'declined' | 'withdrawn'
  createdAt: string
}

const statusLabel: Record<ApiOffer['status'], OfferStatus> = {
  pending: 'Pending',
  countered: 'Countered',
  accepted: 'Accepted',
  declined: 'Declined',
  withdrawn: 'Withdrawn'
}

const mapOffer = (offer: ApiOffer): ClientOffer => {
  const property = usePropertyStore().items.find(item => item.id === String(offer.propertyId))
  return {
    id: String(offer.id),
    propertyId: String(offer.propertyId),
    property: offer.property.title,
    listing: property?.listing ?? 'unknown',
    askingPrice: offer.property.price,
    offeredAmount: offer.offeredAmount,
    clientId: String(offer.buyerId),
    buyer: offer.buyer.name,
    buyerPhone: offer.buyer.phone || '',
    agent: offer.property.agentName,
    message: [offer.terms, offer.depositNote].filter(Boolean).join(' · '),
    status: statusLabel[offer.status],
    counterAmount: offer.counterAmount ?? undefined,
    submittedAt: offer.createdAt
  }
}

export const useOfferStore = defineStore('offers', {
  state: () => ({ items: [] as ClientOffer[], loaded: false, error: '' }),
  getters: {
    forAgent: state => (name: string) => state.items.filter(offer => offer.agent === name),
    forClient: state => (id: string) => state.items.filter(offer => offer.clientId === id)
  },
  actions: {
    async load(token: string, force = false) {
      if (!token || (!force && this.loaded) || import.meta.server) return
      this.error = ''
      try {
        const offers = await apiRequestAllPages<ApiOffer>(page => `/offers?limit=50&page=${page}`, { token }, 50)
        this.items = offers.map(mapOffer)
        this.loaded = true
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Offers could not be loaded.'
      }
    },
    async submit(propertyId: string, data: { offeredAmount: number; terms?: string; depositNote?: string }, token: string) {
      const offer = await apiRequest<ApiOffer>(`/properties/${encodeURIComponent(propertyId)}/offers`, {
        method: 'POST',
        token,
        body: data
      })
      const mapped = mapOffer(offer)
      this.items.unshift(mapped)
      return mapped
    },
    async respond(id: string, status: 'Accepted' | 'Declined', token: string) {
      const current = this.items.find(item => item.id === id)
      if (!current) throw new Error('Offer not found. Refresh the page and try again.')
      const apiStatus = status === 'Declined' && current.status === 'Countered' ? 'withdrawn' : status.toLowerCase()
      const updated = await apiRequest<ApiOffer>(`/offers/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        token,
        body: { status: apiStatus }
      })
      this.replace(updated)
    },
    async counter(id: string, amount: number, token: string) {
      if (!(amount > 0)) throw new Error('Enter a counteroffer greater than zero.')
      const updated = await apiRequest<ApiOffer>(`/offers/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        token,
        body: { status: 'countered', counterAmount: amount }
      })
      this.replace(updated)
    },
    replace(offer: ApiOffer) {
      const mapped = mapOffer(offer)
      const index = this.items.findIndex(item => item.id === mapped.id)
      if (index >= 0) this.items.splice(index, 1, mapped)
      else this.items.unshift(mapped)
    }
  }
})
