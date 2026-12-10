import { defineStore } from 'pinia'
import type { Property } from '~/stores/properties'

export type OwnerListingStatus = 'Pending review' | 'Contact owner' | 'Approved for agent follow-up' | 'Needs more info' | 'Declined' | 'Assigned to agent' | 'Published'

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
    assign(id: string, agentName: string, property: Property) {
      const submission = this.items.find(item => item.id === id)
      if (!submission || submission.status !== 'Approved for agent follow-up' || !submission.photos.length) return false
      submission.assignedAgent = agentName
      submission.publishedProperty = property
      submission.status = 'Assigned to agent'
      useNotifyStore().push({
        type: 'listing',
        title: 'New listing assigned',
        body: `${submission.propertyTitle} has been assigned to you as a draft. Review it and publish when ready.`,
        link: '/agent?tab=listings',
        to: 'name:' + agentName
      })
      return true
    },
    setPublished(id: string, published: boolean) {
      const submission = this.items.find(item => item.id === id)
      if (!submission || !submission.assignedAgent || !submission.publishedProperty ||
        !['Assigned to agent', 'Published'].includes(submission.status)) return false
      submission.status = published ? 'Published' : 'Assigned to agent'
      if (published) {
        useNotifyStore().push({
          type: 'listing',
          title: 'Property advertised',
          body: `${submission.propertyTitle} is now published by ${submission.assignedAgent}.`,
          link: `/property/${submission.publishedProperty.id}`,
          to: 'name:' + submission.ownerName
        })
      }
      return true
    },
  }
})
