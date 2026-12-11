import { defineStore } from 'pinia'

export type RequestStatus = 'New' | 'Contacted' | 'Tour Scheduled' | 'Resolved'
export type RequestQueueStatus = 'New' | 'Unassigned' | 'Assigned' | 'In Progress' | 'Resolved'
export type RequestPriority = 'High' | 'Normal' | 'Urgent'

export interface ClientRequest {
  id: string
  client: string
  phone: string
  email: string
  property: string
  propertyId: string
  price: string
  status: RequestStatus
  statusTag: RequestQueueStatus
  assignedAgent: string
  priority: RequestPriority
  notes: string
  date: string
}

export const useRequestStore = defineStore('requests', {
  state: () => ({
    items: [
      {
        id: 'REQ-1001',
        client: 'Maria Santos',
        phone: '+63 917 555 0192',
        email: 'maria.santos@gmail.com',
        property: 'Uptown Butuan 2BR Condominium',
        propertyId: 'uptown-butuan-2br-condominium',
        price: '₱4,500,000',
        status: 'New',
        statusTag: 'New',
        assignedAgent: 'Daniel Bantillo',
        priority: 'Normal',
        notes: 'Inquiring if unit is move-in ready and if bank financing with BDO or BPI is accepted.',
        date: 'Today, 9:30 AM'
      },
      {
        id: 'REQ-1045',
        client: 'Carlos Mendoza',
        phone: '+63 928 441 8890',
        email: 'carlos.m@yahoo.com',
        property: 'Downtown Butuan Executive Loft',
        propertyId: 'downtown-butuan-executive-loft',
        price: '₱35,000 / mo',
        status: 'Contacted',
        statusTag: 'In Progress',
        assignedAgent: 'Daniel Bantillo',
        priority: 'High',
        notes: 'Looking for 1-year commercial lease for engineering consulting firm. Needs 2 parking slots.',
        date: 'Yesterday, 3:15 PM'
      },
      {
        id: 'REQ-1063',
        client: 'Dr. Leah Gonzales',
        phone: '+63 905 123 9988',
        email: 'leah.g@outlook.com',
        property: 'Modern Tropical House with Pool',
        propertyId: 'modern-tropical-house-with-pool',
        price: '₱12,800,000',
        status: 'Tour Scheduled',
        statusTag: 'In Progress',
        assignedAgent: 'Ace Nathaniel Magbanua',
        priority: 'Urgent',
        notes: 'Client relocating from Davao to Butuan City Hospital. Requested Saturday morning viewing.',
        date: 'Oct 16, 2026'
      },
      {
        id: 'REQ-1062',
        client: 'Client B (Carlos Mendoza)',
        phone: '+63 928 441 8890',
        email: 'carlos.m@yahoo.com',
        property: 'Downtown Butuan Executive Loft',
        propertyId: 'downtown-butuan-executive-loft',
        price: '₱35,000 / mo',
        status: 'New',
        statusTag: 'Unassigned',
        assignedAgent: 'Unassigned',
        priority: 'High',
        notes: 'Interested in a commercial lease.',
        date: 'Oct 18, 2026'
      },
      {
        id: 'REQ-1070',
        client: 'Engr. Roberto Gomez',
        phone: '+63 917 882 1010',
        email: 'roberto.g@gmail.com',
        property: 'J.C. Aquino Commercial Building',
        propertyId: 'jc-aquino-commercial-building',
        price: '₱85,000 / mo',
        status: 'Contacted',
        statusTag: 'In Progress',
        assignedAgent: 'Ace Nathaniel Magbanua',
        priority: 'High',
        notes: 'Interested in a commercial property.',
        date: 'Oct 16, 2026'
      },
      {
        id: 'REQ-1075',
        client: 'Atty. Sofia Reyes',
        phone: '+63 922 776 5432',
        email: 'sofia.r@lawfirm.ph',
        property: 'Riverside Modern Villa - Doongan',
        propertyId: 'riverside-modern-villa-doongan',
        price: '₱9,200,000',
        status: 'Resolved',
        statusTag: 'Resolved',
        assignedAgent: 'John Mark Lugsanay',
        priority: 'Normal',
        notes: 'Client request completed.',
        date: 'Oct 15, 2026'
      }
    ] as ClientRequest[]
  }),
  getters: {
    forAgent: s => (agentName: string) => s.items.filter(request => request.assignedAgent === agentName)
  },
  actions: {
    addRequest(request: Omit<ClientRequest, 'id'>) {
      let id = Date.now()
      while (this.items.some(item => item.id === `REQ-${id}`)) id++
      const item = { ...request, id: `REQ-${id}` }
      this.items.unshift(item)
      return item
    },
    assignAgent(id: string, agentName: string) {
      const request = this.items.find(item => item.id === id)
      if (!request) return
      request.assignedAgent = agentName
      request.statusTag = agentName === 'Unassigned' ? 'Unassigned' : 'Assigned'
    },
    updateStatus(id: string, status: RequestStatus) {
      const request = this.items.find(item => item.id === id)
      if (!request) return
      request.status = status
      request.statusTag = status === 'Resolved'
        ? 'Resolved'
        : status === 'New'
          ? request.assignedAgent === 'Unassigned' ? 'Unassigned' : 'New'
          : 'In Progress'
    }
  }
})
