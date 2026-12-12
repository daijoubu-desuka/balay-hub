import { defineStore } from 'pinia'

export type OwnerListingStatus = 'Pending review' | 'Contact owner' | 'Approved for agent follow-up' | 'Needs more info' | 'Declined'

export interface OwnerListingSubmission {
  id: string
  ownerId: string
  ownerName: string
  ownerEmail: string
  ownerPhone: string
  propertyTitle: string
  listingType: 'Sale' | 'Rent'
  propertyType: string
  location: string
  address: string
  askingPrice: number
  bedrooms: number
  bathrooms: number
  floorArea: number
  description: string
  photos: string[]
  status: OwnerListingStatus
  adminNote: string
  submittedAt: string
  assignedAgent?: string
}

export const useOwnerListingStore = defineStore('owner-listings', {
  state: () => ({ items: [] as OwnerListingSubmission[] }),
  getters: {
    forOwner: state => (ownerId: string) => state.items.filter(item => item.ownerId === ownerId),
    pendingCount: state => state.items.filter(item => item.status === 'Pending review').length
  },
  actions: {
    normalizePhotos() {
      for (const submission of this.items) {
        if (!Array.isArray(submission.photos)) submission.photos = []
      }
    },
    submit(data: Omit<OwnerListingSubmission, 'id' | 'status' | 'adminNote' | 'submittedAt'>) {
      const submission: OwnerListingSubmission = {
        ...data,
        id: `OWN-${Date.now()}`,
        status: 'Pending review',
        adminNote: '',
        submittedAt: new Date().toISOString()
      }
      this.items.unshift(submission)
      return submission
    },
    review(id: string, status: OwnerListingStatus, note = '') {
      const submission = this.items.find(item => item.id === id)
      if (!submission) return
      submission.status = status
      submission.adminNote = note.trim()
    },
    assignAgent(id: string, agentName: string) {
      const submission = this.items.find(item => item.id === id)
      if (!submission || submission.status !== 'Approved for agent follow-up') return false
      submission.assignedAgent = agentName
      return true
    }
  }
})
