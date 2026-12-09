import { defineStore } from 'pinia'

export type OfferStatus = 'Pending' | 'Countered' | 'Accepted' | 'Declined'

export interface ClientOffer {
  id: string
  propertyId: string
  property: string
  listing: 'sale' | 'rent'
  askingPrice: number
  offeredAmount: number
  leaseMonths?: number
  advanceMonths?: number
  securityMonths?: number
  moveInDate?: string
  clientId: string
  buyer: string
  buyerEmail: string
  agent: string
  message: string
  status: OfferStatus
  counterAmount?: number
  submittedAt: string
}

export const useOfferStore = defineStore('offers', {
  state: () => ({ items: [] as ClientOffer[] }),
  getters: {
    forAgent: state => (name: string) => state.items.filter(offer => offer.agent === name),
    forClient: state => (id: string) => state.items.filter(offer => offer.clientId === id)
  },
  actions: {
    submit(data: Omit<ClientOffer, 'id' | 'status' | 'submittedAt'>) {
      const offer: ClientOffer = {
        ...data,
        id: `OFFER-${Date.now()}`,
        status: 'Pending',
        submittedAt: new Date().toISOString()
      }
      this.items.unshift(offer)
      return offer
    },
    respond(id: string, status: 'Accepted' | 'Declined') {
      const offer = this.items.find(item => item.id === id)
      if (!offer || offer.status !== 'Countered') return
      if (status === 'Accepted' && offer.counterAmount) offer.offeredAmount = offer.counterAmount
      offer.status = status
    },
    counterBack(id: string, amount: number) {
      const offer = this.items.find(item => item.id === id)
      if (!offer || offer.status !== 'Countered' || !(amount > 0)) return
      offer.offeredAmount = amount
      offer.counterAmount = undefined
      offer.status = 'Pending'
    },
    counter(id: string, amount: number) {
      const offer = this.items.find(item => item.id === id)
      if (!offer || offer.status === 'Accepted' || offer.status === 'Declined' || !(amount > 0)) return
      offer.counterAmount = amount
      offer.status = 'Countered'
    },
    setStatus(id: string, status: 'Accepted' | 'Declined') {
      const offer = this.items.find(item => item.id === id)
      if (!offer || offer.status === 'Accepted' || offer.status === 'Declined') return
      offer.status = status
    }
  }
})
