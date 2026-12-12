import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages } from '~/utils/api'

export type PayStatus = 'Pending' | 'Paid' | 'Refunded'
export interface Payment {
  id: string
  apiId: string
  date: string
  type: 'Sale' | 'Rent'
  clientName: string
  propertyTitle: string
  location: string
  agent: string
  amount: number
  monthlyRent?: number
  leaseMonths?: number
  commission: number
  status: PayStatus
  clientId?: string
  propertyId?: string
  agentId?: string
}
export interface Activity { id: string; at: string; text: string }

interface ApiPaymentRecord {
  id: number
  reference: string
  recordDate: string
  dealType: 'sale' | 'rent'
  clientName: string
  propertyId?: number | null
  propertyTitle: string
  location: string
  agentId: number
  agentName: string
  amount: number
  monthlyRent?: number | null
  leaseMonths?: number | null
  commission: number
  status: 'pending' | 'paid' | 'refunded'
  createdAt: string
}

const mapPayment = (record: ApiPaymentRecord): Payment => ({
  id: record.reference,
  apiId: String(record.id),
  date: record.recordDate,
  type: record.dealType === 'rent' ? 'Rent' : 'Sale',
  clientName: record.clientName,
  propertyTitle: record.propertyTitle,
  location: record.location,
  agent: record.agentName,
  amount: record.amount,
  monthlyRent: record.monthlyRent ?? undefined,
  leaseMonths: record.leaseMonths ?? undefined,
  commission: record.commission,
  status: record.status === 'paid' ? 'Paid' : record.status === 'refunded' ? 'Refunded' : 'Pending',
  propertyId: record.propertyId == null ? undefined : String(record.propertyId),
  agentId: String(record.agentId)
})

export const usePaymentStore = defineStore('payments', {
  state: () => ({
    items: [] as Payment[],
    activity: [] as Activity[],
    changedId: '',
    loaded: false,
    error: ''
  }),
  actions: {
    async load(token: string, force = false) {
      if (!token || import.meta.server || (this.loaded && !force)) return
      this.error = ''
      try {
        const records = await apiRequestAllPages<ApiPaymentRecord>(page => `/payment-records?limit=100&page=${page}`, { token }, 100)
        this.items = records.map(mapPayment)
        this.loaded = true
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Deal records could not be loaded.'
        throw error
      }
    },
    async add(data: {
      date: string
      type: 'Sale' | 'Rent'
      clientName: string
      propertyTitle: string
      location: string
      amount: number
      monthlyRent?: number
      leaseMonths?: number
      propertyId?: string
      agentId?: string
    }, token: string) {
      const record = await apiRequest<ApiPaymentRecord>('/payment-records', {
        method: 'POST',
        token,
        body: {
          recordDate: data.date,
          dealType: data.type.toLowerCase(),
          clientName: data.clientName,
          propertyTitle: data.propertyTitle,
          location: data.location,
          ...(data.propertyId && /^\d+$/.test(data.propertyId) ? { propertyId: Number(data.propertyId) } : {}),
          ...(data.agentId && /^\d+$/.test(data.agentId) ? { agentId: Number(data.agentId) } : {}),
          ...(data.type === 'Sale'
            ? { amount: data.amount }
            : { monthlyRent: data.monthlyRent, leaseMonths: data.leaseMonths })
        }
      })
      const payment = mapPayment(record)
      this.items.unshift(payment)
      return payment
    },
    async setStatus(id: string, status: PayStatus, token: string) {
      const current = this.items.find(item => item.id === id)
      if (!current) throw new Error('Deal not found. Refresh the page and try again.')
      const updated = await apiRequest<ApiPaymentRecord>(`/payment-records/${encodeURIComponent(current.apiId)}`, {
        method: 'PATCH',
        token,
        body: { status: status.toLowerCase() }
      })
      const payment = mapPayment(updated)
      const index = this.items.findIndex(item => item.id === id)
      if (index >= 0) this.items.splice(index, 1, payment)
      else this.items.unshift(payment)
      this.changedId = id
    }
  }
})
