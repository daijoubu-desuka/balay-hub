import { defineStore } from 'pinia'
import type { Role, User } from '~/stores/auth'
import { apiRequest } from '~/utils/api'

export interface Person { id: string; name: string; role: Role; photoUrl?: string | null }
export interface Msg { id: string; from: string; text: string; at: string; read: boolean }
export interface Thread { id: string; a: Person; b: Person; topic: string; propertyId: string; propertyTitle: string; messages: Msg[] }

interface ApiConversation {
  id: number
  other: { id: number; name: string; role: Role; photoUrl?: string | null }
  topic: string
  property?: { id: number; title: string; slug: string } | null
  unread: number
}

interface ApiMessage {
  id: number
  senderId: number
  body: string
  read: boolean
  createdAt: string
}

export const MAX_MSG = 500
export const canMessage = (x: Person, y: Person) => x.id !== y.id && x.role !== y.role

const mapMessage = (message: ApiMessage): Msg => ({
  id: String(message.id),
  from: String(message.senderId),
  text: message.body,
  at: message.createdAt,
  read: message.read
})

export const useMessageStore = defineStore('messages', {
  state: () => ({
    threads: [] as Thread[],
    contacts: [] as Person[],
    error: '',
    loaded: false
  }),
  getters: {
    mine: s => (me: Person | null) => me
      ? s.threads.filter(t => t.a.id === me.id || t.b.id === me.id)
          .sort((x, y) => (y.messages.at(-1)?.at ?? '').localeCompare(x.messages.at(-1)?.at ?? ''))
      : [],
    unreadIn: () => (thread: Thread, meId: string) => thread.messages.filter(message => message.from !== meId && !message.read).length,
    unread: s => (me: Person | null) => me
      ? s.threads.filter(t => t.a.id === me.id || t.b.id === me.id).reduce((count, thread) =>
          count + thread.messages.filter(message => message.from !== me.id && !message.read).length, 0)
      : 0
  },
  actions: {
    async load(user: User, token: string) {
      const current: Person = { id: user.id, name: user.name, role: user.role, photoUrl: user.photoUrl }
      try {
        await this.refreshList(current, token, true)
        this.contacts = (await apiRequest<Array<{ id: number; name: string; role: Role; photoUrl?: string | null }>>('/conversations/contacts', { token }))
          .map(person => ({ ...person, id: String(person.id) }))
        this.loaded = true
        this.error = ''
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Messages could not be loaded.'
        throw error
      }
    },
    async refreshList(user: Person, token: string, includeMessages = false) {
      const conversations = await apiRequest<ApiConversation[]>('/conversations', { token })
      const currentThreads = new Map(this.threads.map(thread => [thread.id, thread]))
      const listed = await Promise.all(conversations.map(async conversation => {
        const id = String(conversation.id)
        const other: Person = {
          id: String(conversation.other.id),
          name: conversation.other.name,
          role: conversation.other.role,
          photoUrl: conversation.other.photoUrl
        }
        const existing = currentThreads.get(id)
        const messages = includeMessages || !existing
          ? await apiRequest<ApiMessage[]>(`/conversations/${id}/messages`, { token })
          : existing.messages
        return {
          id,
          a: user,
          b: other,
          topic: conversation.topic,
          propertyId: conversation.property ? String(conversation.property.id) : '',
          propertyTitle: conversation.property?.title || '',
          messages: Array.isArray(messages) ? messages.map(message => 'body' in message ? mapMessage(message) : message) : []
        }
      }))
      this.threads = listed
      this.error = ''
    },
    async pollMessages(id: string, token: string) {
      if (!/^\d+$/.test(id)) throw new Error('Invalid conversation ID.')
      const thread = this.threads.find(item => item.id === id)
      const latest = thread?.messages.at(-1)?.at
      const after = latest
        ? new Date(new Date(latest).getTime() - 1000).toISOString()
        : undefined
      const suffix = after ? `?after=${encodeURIComponent(after)}` : ''
      const messages = await apiRequest<ApiMessage[]>(`/conversations/${id}/messages${suffix}`, { token })
      if (thread) {
        const merged = new Map(thread.messages.map(message => [message.id, message]))
        for (const message of messages) merged.set(String(message.id), mapMessage(message))
        thread.messages = [...merged.values()].sort((a, b) => a.at.localeCompare(b.at) || Number(a.id) - Number(b.id))
      }
      this.error = ''
    },
    async open(me: Person, other: Person, token: string, property?: { id: string; title: string }) {
      if (!canMessage(me, other) || !/^\d+$/.test(other.id)) throw new Error('You can only message an active BahayHub user with a different role.')
      const body: { userId: number; propertyId?: number; topic?: string } = { userId: Number(other.id) }
      if (property && /^\d+$/.test(property.id)) {
        body.propertyId = Number(property.id)
        body.topic = 'Property inquiry'
      }
      const conversation = await apiRequest<ApiConversation>('/conversations', { method: 'POST', token, body })
      const id = String(conversation.id)
      const thread: Thread = {
        id,
        a: me,
        b: {
          id: String(conversation.other.id),
          name: conversation.other.name,
          role: conversation.other.role
        },
        topic: conversation.topic || 'Conversation',
        propertyId: conversation.property ? String(conversation.property.id) : property?.id || '',
        propertyTitle: conversation.property?.title || property?.title || '',
        messages: []
      }
      const existing = this.threads.findIndex(item => item.id === id)
      if (existing < 0) this.threads.unshift(thread)
      else this.threads[existing] = thread
      await this.loadMessages(id, token)
      return id
    },
    async loadMessages(id: string, token: string) {
      if (!/^\d+$/.test(id)) throw new Error('Invalid conversation ID.')
      const messages = await apiRequest<ApiMessage[]>(`/conversations/${id}/messages`, { token })
      const thread = this.threads.find(item => item.id === id)
      if (thread) thread.messages = messages.map(mapMessage)
      this.error = ''
      return messages
    },
    async send(threadId: string, raw: string, token: string) {
      const text = raw.trim()
      if (!/^\d+$/.test(threadId) || !text || text.length > MAX_MSG) throw new Error(`Messages must be 1–${MAX_MSG} characters.`)
      const message = await apiRequest<ApiMessage>(`/conversations/${threadId}/messages`, {
        method: 'POST',
        token,
        body: { body: text }
      })
      const thread = this.threads.find(item => item.id === threadId)
      if (thread && !thread.messages.some(item => item.id === String(message.id))) {
        thread.messages.push(mapMessage(message))
        thread.messages.sort((a, b) => a.at.localeCompare(b.at) || Number(a.id) - Number(b.id))
      }
      this.error = ''
    },
    async markRead(threadId: string, meId: string, token: string) {
      if (!/^\d+$/.test(threadId)) throw new Error('Invalid conversation ID.')
      await apiRequest(`/conversations/${threadId}/read`, { method: 'PATCH', token })
      const thread = this.threads.find(item => item.id === threadId)
      thread?.messages.forEach(message => {
        if (message.from !== meId) message.read = true
      })
    }
  }
})
