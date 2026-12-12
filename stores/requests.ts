import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages } from '~/utils/api'

export type RequestStatus = 'New' | 'Contacted' | 'Tour Scheduled' | 'Resolved'
export type RequestQueueStatus = 'New' | 'Unassigned' | 'Assigned' | 'In Progress' | 'Resolved'
export type RequestPriority = 'High' | 'Normal' | 'Urgent'

export interface ClientRequest {
  id: string
  client: string
  clientId: string
  phone: string
  email: string
  property: string
  propertyId: string
  price: string
  status: RequestStatus
  statusTag: RequestQueueStatus
  assignedAgent: string
  assignedAgentId: string
  priority: RequestPriority
  notes: string
  date: string
}

interface ApiInquiry {
  id: number
  propertyId: number
  clientId: number
  message: string
  priority: 'normal' | 'high' | 'urgent'
  routingStatus: 'new' | 'assigned' | 'contacted' | 'tour_scheduled' | 'in_progress' | 'resolved'
  assignedAgentId?: number | null
  assignedAgent?: { id: number; name: string } | null
  clientEmail?: string | null
  createdAt: string
  property?: { id: number; title: string; agentId: number }
  client?: { id: number; firstName: string; lastName: string; phone?: string | null }
}

const requestStatus = (status: ApiInquiry['routingStatus']): RequestStatus => {
  if (status === 'contacted' || status === 'in_progress') return 'Contacted'
  if (status === 'tour_scheduled') return 'Tour Scheduled'
  if (status === 'resolved') return 'Resolved'
  return 'New'
}

const queueStatus = (status: ApiInquiry['routingStatus'], assigned: boolean): RequestQueueStatus => {
  if (status === 'resolved') return 'Resolved'
  if (status === 'contacted' || status === 'tour_scheduled' || status === 'in_progress') return 'In Progress'
  return assigned ? 'Assigned' : 'Unassigned'
}

const mapInquiry = (inquiry: ApiInquiry): ClientRequest => {
  const assigned = inquiry.assignedAgent
  const status = requestStatus(inquiry.routingStatus)
  return {
    id: String(inquiry.id),
    client: [inquiry.client?.firstName, inquiry.client?.lastName].filter(Boolean).join(' ') || 'Client',
    clientId: String(inquiry.clientId),
    phone: inquiry.client?.phone || '',
    email: inquiry.clientEmail || '',
    property: inquiry.property?.title || 'Property inquiry',
    propertyId: String(inquiry.propertyId),
    price: 'Price on request',
    status,
    statusTag: queueStatus(inquiry.routingStatus, !!assigned),
    assignedAgent: assigned?.name || 'Unassigned',
    assignedAgentId: assigned ? String(assigned.id) : '',
    priority: inquiry.priority === 'urgent' ? 'Urgent' : inquiry.priority === 'high' ? 'High' : 'Normal',
    notes: inquiry.message,
    date: new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(inquiry.createdAt))
  }
}

export const useRequestStore = defineStore('requests', {
  state: () => ({
    items: [] as ClientRequest[],
    loaded: false,
    error: ''
  }),
  getters: {
    forAgent: s => (agentId: string) => s.items.filter(request => request.assignedAgentId === agentId)
  },
  actions: {
    async load(token: string, force = false) {
      if (!token || import.meta.server || (this.loaded && !force)) return
      this.error = ''
      try {
        const inquiries = await apiRequestAllPages<ApiInquiry>(page => `/inquiries?limit=50&page=${page}`, { token }, 50)
        this.items = inquiries.map(mapInquiry)
        this.loaded = true
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Client inquiries could not be loaded.'
        throw error
      }
    },
    async submit(propertyId: string, message: string, token: string) {
      if (!/^\d+$/.test(propertyId)) throw new Error('This property does not have a valid API ID.')
      const inquiry = await apiRequest<ApiInquiry>(`/properties/${encodeURIComponent(propertyId)}/inquiries`, {
        method: 'POST',
        token,
        body: { message }
      })
      const mapped = mapInquiry(inquiry)
      this.items.unshift(mapped)
      return mapped
    },
    async assignAgent(id: string, agentId: string | null, token: string) {
      const updated = await apiRequest<ApiInquiry>(`/inquiries/${encodeURIComponent(id)}/route`, {
        method: 'PATCH',
        token,
        body: { assignedAgentId: agentId ? Number(agentId) : null }
      })
      this.replace(updated)
    },
    async updateStatus(id: string, status: RequestStatus, token: string) {
      const routingStatus = status === 'Contacted'
        ? 'contacted'
        : status === 'Tour Scheduled'
          ? 'tour_scheduled'
          : status === 'Resolved'
            ? 'resolved'
            : 'new'
      const updated = await apiRequest<ApiInquiry>(`/inquiries/${encodeURIComponent(id)}/route`, {
        method: 'PATCH',
        token,
        body: { routingStatus }
      })
      this.replace(updated)
    },
    async updatePriority(id: string, priority: RequestPriority, token: string) {
      const updated = await apiRequest<ApiInquiry>(`/inquiries/${encodeURIComponent(id)}/route`, {
        method: 'PATCH',
        token,
        body: { priority: priority.toLowerCase() }
      })
      this.replace(updated)
    },
    replace(inquiry: ApiInquiry) {
      const mapped = mapInquiry(inquiry)
      const index = this.items.findIndex(item => item.id === mapped.id)
      if (index >= 0) this.items.splice(index, 1, mapped)
      else this.items.unshift(mapped)
    }
  }
})
