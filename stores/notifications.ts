import { defineStore } from 'pinia'
import type { User } from '~/stores/auth'
import { apiRequest } from '~/utils/api'
import {
  countUnread,
  markAllNotificationsRead,
  markNotificationRead,
  mergeNotifications
} from '~/utils/notificationState'

export interface Notice {
  id: string
  type: string
  title: string
  body: string
  createdAt: string
  read: boolean
  link: string
}

interface ApiNotice extends Omit<Notice, 'id' | 'link'> {
  id: number
  link?: string | null
}

const mapNotice = (notice: ApiNotice): Notice => ({
  ...notice,
  id: String(notice.id),
  link: notice.link || '/'
})

export const useNotifyStore = defineStore('notifications', {
  state: () => ({ items: [] as Notice[], error: '' }),
  getters: {
    forUser: s => (user: User | null) => user ? s.items : [],
    unreadCount: s => countUnread(s.items)
  },
  actions: {
    async load(token: string) {
      try {
        const notices = await apiRequest<ApiNotice[]>('/notifications?limit=60', { token })
        this.items = mergeNotifications(this.items, notices.map(mapNotice))
        this.error = ''
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Notifications could not be loaded.'
        throw error
      }
    },
    async read(id: string, token: string) {
      if (!/^\d+$/.test(id)) throw new Error('Invalid notification ID.')
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH', token })
      this.items = markNotificationRead(this.items, id)
    },
    async readAll(token: string) {
      await apiRequest('/notifications/read-all', { method: 'POST', token })
      this.items = markAllNotificationsRead(this.items)
    }
  }
})
