import { defineStore } from 'pinia'
import { apiRequest } from '~/utils/api'
import type { Role } from '~/stores/auth'

export interface Profile { photo: string; phone: string; about: string; title: string; updatedAt: string }
const blank = (): Profile => ({ photo: '', phone: '', about: '', title: '', updatedAt: '' })
export const useProfileStore = defineStore('profiles', {
  state: () => ({
    items: {} as Record<string, Profile>
  }),
  getters: {
    of: s => (id: string): Profile => s.items[id] ?? blank()
  },
  actions: {
    async save(user: { id: string; name: string; role: Role }, next: Omit<Profile, 'updatedAt'>, token: string) {
      const prev = this.of(user.id)
      if (next.phone === prev.phone && next.title === prev.title && next.about === prev.about) return false
      const updated = await apiRequest<{ phone?: string | null; title?: string | null; about?: string | null; updatedAt?: string }>('/users/me', {
        method: 'PATCH',
        token,
        body: { phone: next.phone, title: next.title, about: next.about }
      })
      this.items[user.id] = {
        ...next,
        photo: prev.photo,
        updatedAt: updated.updatedAt || new Date().toISOString()
      }
      const auth = useAuthStore()
      if (auth.user) {
        auth.user.phone = updated.phone ?? next.phone
        auth.user.title = updated.title ?? next.title
        auth.user.about = updated.about ?? next.about
      }
      return true
    },
    async uploadPhoto(userId: string, file: File, token: string) {
      const body = new FormData()
      body.set('photo', file)
      const updated = await apiRequest<{ photoUrl?: string | null }>('/users/me/photo', { method: 'POST', token, body })
      const photo = updated.photoUrl || ''
      this.items[userId] = { ...this.of(userId), photo }
      const auth = useAuthStore()
      if (auth.user?.id === userId) auth.user.photoUrl = photo || null
      return photo
    },
    async removePhoto(userId: string, token: string) {
      const updated = await apiRequest<{ photoUrl?: string | null }>('/users/me/photo', { method: 'DELETE', token })
      const photo = updated.photoUrl || ''
      this.items[userId] = { ...this.of(userId), photo }
      const auth = useAuthStore()
      if (auth.user?.id === userId) auth.user.photoUrl = photo || null
    }
  }
})
