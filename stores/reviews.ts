import { defineStore } from 'pinia'
import { apiRequest } from '~/utils/api'

export interface Review {
  id: string
  agent: string
  authorId: string
  author: string
  rating: number
  text: string
  date: string
  deal: string
  mine: boolean
}

interface ApiReview {
  id: number
  agentId: number
  author: string
  rating: number
  text: string
  deal?: string | null
  date: string
  mine: boolean
}

const mapReview = (review: ApiReview, agent: string, userId: string): Review => ({
  id: String(review.id),
  agent,
  authorId: review.mine ? userId : '',
  author: review.author,
  rating: review.rating,
  text: review.text,
  date: review.date,
  deal: review.deal || 'Client review',
  mine: review.mine
})

export const useReviewStore = defineStore('reviews', {
  state: () => ({ items: [] as Review[], error: '' }),
  getters: {
    forAgent: s => (name: string) => s.items.filter(r => r.agent === name).sort((a, b) => b.date.localeCompare(a.date)),
    stats: s => (name: string) => {
      const list = s.items.filter(r => r.agent === name)
      const avg = list.length ? Math.round((list.reduce((n, r) => n + r.rating, 0) / list.length) * 10) / 10 : 0
      return { count: list.length, avg, bars: [5, 4, 3, 2, 1].map(st => ({ st, n: list.filter(r => r.rating === st).length })) }
    }
  },
  actions: {
    async load(agentId: string, agent: string, userId: string, token?: string) {
      this.error = ''
      try {
        const reviews = await apiRequest<ApiReview[]>(`/agents/${encodeURIComponent(agentId)}/reviews`, { token })
        this.items = [
          ...this.items.filter(review => review.agent !== agent),
          ...reviews.map(review => mapReview(review, agent, userId))
        ]
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Agent reviews could not be loaded.'
        throw error
      }
    },
    async write(agentId: string, agent: string, userId: string, rating: number, text: string, deal: string, token: string) {
      const review = await apiRequest<ApiReview>(`/agents/${encodeURIComponent(agentId)}/reviews`, {
        method: 'PUT',
        token,
        body: { rating, text: text.trim(), deal }
      })
      const mapped = mapReview(review, agent, userId)
      const index = this.items.findIndex(item => item.agent === agent && item.mine)
      if (index >= 0) this.items.splice(index, 1, mapped)
      else this.items.unshift(mapped)
      return index < 0
    }
  }
})
