import { defineStore } from 'pinia'
import { apiRequestAllPages } from '~/utils/api'

export interface Agent {
  id: number
  slug: string
  firstName: string
  lastName: string
  name: string
  initials: string
  photoUrl?: string | null
  title: string
  about: string
  prcVerified: boolean
  licenseType: string
  yearsExperience: number
  areasServed: string[]
  activeListings: number
  closedDeals: number
  rating: number
  reviewCount: number
}

export const useAgentDirectoryStore = defineStore('agents', {
  state: () => ({ items: [] as Agent[], loaded: false, loading: false, error: '' }),
  actions: {
    async load() {
      if (this.loaded || this.loading || import.meta.server) return
      this.loading = true
      try {
        this.items = await apiRequestAllPages<Agent>(page => `/agents?limit=50&page=${page}`, {}, 50)
        this.loaded = true
        this.error = ''
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'The agent directory could not be loaded.'
      } finally {
        this.loading = false
      }
    }
  }
})
