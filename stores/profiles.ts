import { defineStore } from 'pinia'
import { apiRequest } from '~/utils/api'
import type { Role } from '~/stores/auth'
import { splitProfileName } from '~/utils/profileName'

export interface Profile { name: string; photo: string; phone: string; about: string; title: string; updatedAt: string }
const blank = (): Profile => ({ name: '', photo: '', phone: '', about: '', title: '', updatedAt: '' })
export const useProfileStore = defineStore('profiles', {
  state: () => ({
    items: {} as Record<string, Profile>
  }),
  getters: {
    of: s => (id: string): Profile => s.items[id] ?? blank()
  },
  actions: {
    async save(user: { id: string; name: string; firstName?: string; lastName?: string; role: Role }, next: Omit<Profile, 'updatedAt'>, token: string) {
      const prev = this.of(user.id)
      if (next.name === prev.name && next.phone === prev.phone && next.title === prev.title && next.about === prev.about) return false
      const name = next.name !== prev.name ? splitProfileName(next.name) : null
      if (next.name !== prev.name && !name) throw new Error('Enter both your first and last name.')
      const body: Record<string, string | null> = { phone: next.phone || null, title: next.title, about: next.about }
      if (name) {
        body.firstName = name.firstName
        body.lastName = name.lastName
      }
      const updated = await apiRequest<{
        firstName?: string
        lastName?: string
        name?: string
        phone?: string | null
        title?: string | null
        about?: string | null
        updatedAt?: string
      }>('/users/me', {
        method: 'PATCH',
        token,
        body
      })
      const updatedFirstName = updated.firstName ?? name?.firstName ?? user.firstName
      const updatedLastName = updated.lastName ?? name?.lastName ?? user.lastName
      const updatedName = updated.name || [updatedFirstName, updatedLastName].filter(Boolean).join(' ') || user.name
      this.items[user.id] = {
        ...next,
        name: updatedName,
        photo: prev.photo,
        updatedAt: updated.updatedAt || new Date().toISOString()
      }
      const auth = useAuthStore()
      if (auth.user) {
        auth.user.firstName = updatedFirstName
        auth.user.lastName = updatedLastName
        auth.user.name = updatedName
        auth.user.phone = updated.phone ?? next.phone
        auth.user.title = updated.title ?? next.title
        auth.user.about = updated.about ?? next.about
      }
      return true
    },
    async uploadPhoto(userId: string, file: File, token: string) {
      const body = new FormData()
      body.set('file', file)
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
