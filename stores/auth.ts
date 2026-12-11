import { defineStore } from 'pinia'
import { apiRequest, ApiError } from '~/utils/api'

export type Role = 'client' | 'agent' | 'admin'
export interface User {
  id: string
  name: string
  email: string
  role: Role
  phone?: string | null
  status?: string
  prcVerified?: boolean
  photoUrl?: string | null
  title?: string | null
  about?: string | null
}

interface ApiUser {
  id: number
  name: string
  firstName?: string
  lastName?: string
  email: string
  role: Role
  phone?: string | null
  status?: string
  prcVerified?: boolean
  photoUrl?: string | null
  title?: string | null
  about?: string | null
}

interface ApiDirectoryUser extends ApiUser {
  id: number
  firstName?: string
  lastName?: string
}

interface AuthResponse {
  accessToken: string
  refreshToken?: string
  expiresIn: number
  user: ApiUser
}

interface SignupData {
  name: string
  email: string
  password: string
  role: Exclude<Role, 'admin'>
  phone: string
  verification: Record<string, string | number | boolean>
}

const SESSION_KEY = 'bahayhub_api_session'

const toUser = (user: ApiUser): User => ({
  ...user,
  id: String(user.id),
  name: user.name || [user.firstName, user.lastName].filter(Boolean).join(' ')
})

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    users: [] as User[],
    accessToken: '',
    refreshToken: '',
    authError: '',
    ready: false
  }),
  getters: {
    isLoggedIn: s => !!s.user,
    initials: s => (s.user ? s.user.name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() : '')
  },
  actions: {
    async hydrate() {
      if (this.ready || import.meta.server) return
      this.ready = true
      localStorage.removeItem('bahayhub_users')
      sessionStorage.removeItem('bahayhub_session')

      const raw = sessionStorage.getItem(SESSION_KEY)
      if (!raw) return

      try {
        const stored = JSON.parse(raw) as Pick<AuthResponse, 'accessToken' | 'refreshToken'>
        this.accessToken = stored.accessToken || ''
        this.refreshToken = stored.refreshToken || ''
        if (!this.accessToken && !this.refreshToken) {
          this.clearSession()
          return
        }

        try {
          const user = await apiRequest<ApiUser>('/auth/me', { token: this.accessToken })
          this.user = toUser(user)
          await this.loadRoleData()
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error
          await this.refreshSession()
        }
      } catch (error) {
        this.authError = error instanceof Error ? error.message : 'Your session could not be restored.'
        this.clearSession()
      }
    },
    async refreshSession() {
      const result = await apiRequest<AuthResponse>('/auth/refresh', {
        method: 'POST',
        body: this.refreshToken ? { refreshToken: this.refreshToken } : {}
      })
      this.setSession(result)
      await this.loadRoleData()
    },
    async login(email: string, password: string, role: Role) {
      await this.hydrate()
      this.authError = ''
      try {
        const result = await apiRequest<AuthResponse>('/auth/login', {
          method: 'POST',
          body: { email: email.trim().toLowerCase(), password, role }
        })
        this.setSession(result)
        await this.loadRoleData()
        return { ok: true as const }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not sign in.'
        this.authError = message
        return { ok: false as const, error: message }
      }
    },
    async signup(data: SignupData) {
      this.authError = ''
      try {
        const result = await apiRequest<{ user: ApiUser; requiresApproval: boolean; message: string }>('/auth/register', {
          method: 'POST',
          body: {
            role: data.role,
            fullName: data.name.trim(),
            email: data.email.trim().toLowerCase(),
            password: data.password,
            phone: data.phone.replace(/[\s-]/g, ''),
            acceptTerms: true,
            ...data.verification
          }
        })
        return { ok: true as const, id: String(result.user.id), requiresApproval: result.requiresApproval }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not create the account.'
        this.authError = message
        return { ok: false as const, error: message }
      }
    },
    setSession(result: AuthResponse) {
      this.accessToken = result.accessToken
      this.refreshToken = result.refreshToken || ''
      this.user = toUser(result.user)
      useProfileStore().items[this.user.id] = {
        photo: this.user.photoUrl || '',
        phone: this.user.phone || '',
        title: this.user.title || '',
        about: this.user.about || '',
        updatedAt: ''
      }
      if (import.meta.client) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          accessToken: this.accessToken,
          refreshToken: this.refreshToken
        }))
      }
    },
    async loadUsers() {
      if (this.user?.role !== 'admin' || !this.accessToken || import.meta.server) return
      const users = await apiRequest<ApiDirectoryUser[]>('/users?limit=50&page=1', { token: this.accessToken })
      this.users = users.map(user => toUser(user))
    },
    async createAgent(data: { firstName: string; lastName: string; email: string; password: string; phone?: string }) {
      if (this.user?.role !== 'admin' || !this.accessToken) throw new Error('Administrator access is required to create an agent account.')
      const user = await apiRequest<ApiUser>('/users', {
        method: 'POST',
        token: this.accessToken,
        body: {
          ...data,
          email: data.email.trim().toLowerCase(),
          roleName: 'agent'
        }
      })
      const mapped = toUser(user)
      this.users.unshift(mapped)
      return mapped
    },
    async loadRoleData() {
      if (!this.user || !this.accessToken || import.meta.server) return
      const offers = useOfferStore()
      await offers.load(this.accessToken)
      if (this.user.role === 'client') {
        const properties = usePropertyStore()
        const checks = useIdCheckStore()
        try {
          await properties.loadFavorites(this.accessToken)
        } catch (error) {
          properties.error = error instanceof Error ? error.message : 'Saved properties could not be loaded.'
        }
        try {
          await checks.loadMine(this.accessToken)
        } catch (error) {
          checks.error = error instanceof Error ? error.message : 'Your identity status could not be loaded.'
        }
      } else if (this.user.role === 'agent') {
        const credentials = useCredentialStore()
        try {
          await credentials.loadMine(this.accessToken)
        } catch (error) {
          credentials.error = error instanceof Error ? error.message : 'Your license status could not be loaded.'
        }
      } else {
        try {
          await this.loadUsers()
        } catch (error) {
          this.authError = error instanceof Error ? error.message : 'The user directory could not be loaded.'
        }
      }
    },
    clearSession() {
      this.user = null
      this.accessToken = ''
      this.refreshToken = ''
      this.users = []
      const properties = usePropertyStore()
      properties.saved = []
      properties.appointments = []
      const offers = useOfferStore()
      offers.items = []
      offers.loaded = false
      offers.error = ''
      if (import.meta.client) sessionStorage.removeItem(SESSION_KEY)
    },
    async logout() {
      const token = this.accessToken
      const refreshToken = this.refreshToken
      this.clearSession()
      if (!token && !refreshToken) return

      await apiRequest('/auth/logout', {
        method: 'POST',
        token,
        body: refreshToken ? { refreshToken } : {}
      })
    }
  }
})
