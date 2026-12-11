import { defineStore } from 'pinia'
import type { Property } from '~/stores/properties'

export type OwnerListingStatus = 'Pending review' | 'Contact owner' | 'Approved for agent follow-up' | 'Needs more info' | 'Declined' | 'Published'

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
  publishedProperty?: Property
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
      useNotifyStore().push({
        type: 'listing',
        title: 'Owner property submitted',
        body: `${submission.ownerName} submitted ${submission.propertyTitle} for review.`,
        link: '/admin?tab=listing-review',
        to: 'admin'
      })
      return submission
    },
    review(id: string, status: OwnerListingStatus, note = '') {
      const submission = this.items.find(item => item.id === id)
      if (!submission) return
      submission.status = status
      submission.adminNote = note.trim()
      useNotifyStore().push({
        type: 'listing',
        title: 'Property submission updated',
        body: `${submission.propertyTitle}: ${status}${submission.adminNote ? ` — ${submission.adminNote}` : ''}`,
        link: '/account',
        to: 'name:' + submission.ownerName
      })
    },
    publish(id: string, agentName: string, property: Property) {
      const submission = this.items.find(item => item.id === id)
      if (!submission || submission.status !== 'Approved for agent follow-up' || !submission.photos.length) return
      submission.assignedAgent = agentName
      submission.publishedProperty = property
      submission.status = 'Published'
      useNotifyStore().push({
        type: 'listing',
        title: 'Property advertised',
        body: `${submission.propertyTitle} has been assigned to ${agentName} and published.`,
        link: `/property/${property.id}`,
        to: 'name:' + submission.ownerName
      })
    }
  }
})
