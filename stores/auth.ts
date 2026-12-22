import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages, ApiError } from '~/utils/api'
import { buildRegistrationPayload } from '~/utils/registrationPayload'
import { saveDemoAgentEvidence } from '~/utils/demoAgentEvidence'

export type Role = 'client' | 'agent' | 'admin'
export interface User {
  id: string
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

interface ApiUser {
  id: number
  name: string
  firstName?: string
  lastName?: string
  email: string
  role: Role | { id: number; name: Role; description?: string | null }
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
  files: Record<string, File | null>
  keepLocalDemoCopy: boolean
}

const SESSION_KEY = 'bahayhub_api_session'

const toUser = (user: ApiUser): User => ({
  ...user,
  id: String(user.id),
  role: typeof user.role === 'string' ? user.role : user.role.name,
  name: user.name || [user.firstName, user.lastName].filter(Boolean).join(' ')
})

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    users: [] as User[],
    usersLoaded: false,
    usersError: '',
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
          this.syncProfile()
          await this.loadRoleData()
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error
          await this.refreshSession()
          await this.loadRoleData()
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
      let result: { user: ApiUser; requiresApproval: boolean; message: string }
      try {
        result = await apiRequest<{ user: ApiUser; requiresApproval: boolean; message: string }>('/auth/register', {
          method: 'POST',
          body: buildRegistrationPayload({
            role: data.role,
            fullName: data.name.trim(),
            email: data.email.trim().toLowerCase(),
            password: data.password,
            phone: data.phone.replace(/[\s-]/g, ''),
            acceptTerms: true,
            ...data.verification
          }, data.files)
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not create the account.'
        this.authError = message
        return { ok: false as const, error: message }
      }

      let demoEvidenceSaved = false
      let demoEvidenceError = ''
      if (data.role === 'agent' && data.keepLocalDemoCopy) {
        try {
          await saveDemoAgentEvidence({
            agentId: String(result.user.id),
            fullName: data.name.trim(),
            verification: data.verification,
            files: data.files
          })
          demoEvidenceSaved = true
        } catch (error) {
          demoEvidenceError = error instanceof Error ? error.message : 'A browser copy of the documents could not be saved.'
        }
      }

      return {
        ok: true as const,
        id: String(result.user.id),
        requiresApproval: result.requiresApproval,
        demoEvidenceSaved,
        demoEvidenceError
      }
    },
    async requestPasswordReset(email: string) {
      return apiRequest<{ requested: boolean; message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim().toLowerCase() }
      })
    },
    async issueTemporaryPassword(userId: string) {
      if (this.user?.role !== 'admin' || !this.accessToken) {
        throw new Error('Administrator access is required to reset a user password.')
      }
      const result = await apiRequest<{ temporaryPassword: string }>(`/users/${encodeURIComponent(userId)}/reset-password`, {
        method: 'POST',
        token: this.accessToken
      })
      return result.temporaryPassword
    },
    async changeOwnPassword(currentPassword: string, newPassword: string) {
      if (!this.accessToken) throw new Error('Sign in again before changing your password.')
      await apiRequest<{ passwordChanged: boolean }>('/users/me/password', {
        method: 'PATCH',
        token: this.accessToken,
        body: { currentPassword, newPassword }
      })
    },
    setSession(result: AuthResponse) {
      this.accessToken = result.accessToken
      this.refreshToken = result.refreshToken || ''
      this.user = toUser(result.user)
      this.syncProfile()
      if (import.meta.client) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          accessToken: this.accessToken,
          refreshToken: this.refreshToken
        }))
      }
    },
    syncProfile() {
      if (!this.user) return
      const profiles = useProfileStore()
      const current = profiles.of(this.user.id)
      profiles.items[this.user.id] = {
        ...current,
        name: this.user.name,
        photo: this.user.photoUrl || '',
        phone: this.user.phone || '',
        title: this.user.title || '',
        about: this.user.about || ''
      }
    },
    async loadUsers() {
      if (this.user?.role !== 'admin' || !this.accessToken || import.meta.server) return
      this.usersLoaded = false
      this.usersError = ''
      try {
        const users = await apiRequestAllPages<ApiDirectoryUser>(page => `/users?limit=50&page=${page}`, { token: this.accessToken }, 50)
        this.users = users.map(user => toUser(user))
        this.usersLoaded = true
      } catch (error) {
        this.usersError = error instanceof Error ? error.message : 'The agent directory could not be loaded.'
        throw error
      }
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
      if (this.user.role === 'agent' && this.user.status === 'pending') {
        const credentials = useCredentialStore()
        try {
          await credentials.loadMine(this.accessToken)
        } catch (error) {
          credentials.error = error instanceof Error ? error.message : 'Your license status could not be loaded.'
        }
        return
      }
      const offers = useOfferStore()
      await offers.load(this.accessToken)
      const requests = useRequestStore()
      try {
        await requests.load(this.accessToken)
      } catch (error) {
        requests.error = error instanceof Error ? error.message : 'Client inquiries could not be loaded.'
      }
      const messages = useMessageStore()
      try {
        await messages.load(this.user, this.accessToken)
      } catch (error) {
        messages.error = error instanceof Error ? error.message : 'Messages could not be loaded.'
      }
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
        try {
          await properties.loadAppointments(this.accessToken)
        } catch (error) {
          properties.appointmentsError = error instanceof Error ? error.message : 'Your appointments could not be loaded.'
        }
      } else if (this.user.role === 'agent') {
        const credentials = useCredentialStore()
        const properties = usePropertyStore()
        const payments = usePaymentStore()
        await properties.load()
        try {
          await credentials.loadMine(this.accessToken)
        } catch (error) {
          credentials.error = error instanceof Error ? error.message : 'Your license status could not be loaded.'
        }
        await properties.loadMine(this.accessToken)
        try {
          await properties.loadAppointments(this.accessToken)
        } catch (error) {
          properties.error = error instanceof Error ? error.message : 'Your appointments could not be loaded.'
        }
        try {
          await properties.loadPropertyTypes(this.accessToken)
        } catch (error) {
          properties.listingsError = error instanceof Error ? error.message : 'Property types could not be loaded.'
        }
        try {
          await payments.load(this.accessToken)
        } catch (error) {
          payments.error = error instanceof Error ? error.message : 'Your deal records could not be loaded.'
        }
      } else {
        const credentials = useCredentialStore()
        const checks = useIdCheckStore()
        const properties = usePropertyStore()
        const payments = usePaymentStore()
        await properties.load()
        try {
          await credentials.loadQueue(this.accessToken)
        } catch (error) {
          credentials.error = error instanceof Error ? error.message : 'The license review queue could not be loaded.'
        }
        try {
          await checks.loadQueue(this.accessToken)
        } catch (error) {
          checks.error = error instanceof Error ? error.message : 'The identity review queue could not be loaded.'
        }
        try {
          await this.loadUsers()
        } catch (error) {
          this.authError = error instanceof Error ? error.message : 'The user directory could not be loaded.'
        }
        try {
          await properties.loadReviewQueue(this.accessToken)
        } catch (error) {
          properties.reviewQueueError = error instanceof Error ? error.message : 'The listing review queue could not be loaded.'
        }
        try {
          await properties.loadAppointments(this.accessToken)
        } catch (error) {
          properties.appointmentsError = error instanceof Error ? error.message : 'Appointments could not be loaded.'
        }
        try {
          await payments.load(this.accessToken)
        } catch (error) {
          payments.error = error instanceof Error ? error.message : 'Deal records could not be loaded.'
        }
      }
    },
    clearSession() {
      this.user = null
      this.accessToken = ''
      this.refreshToken = ''
      this.users = []
      this.usersLoaded = false
      this.usersError = ''
      const properties = usePropertyStore()
      properties.saved = []
      properties.favorites = []
      properties.favoritesError = ''
      properties.appointmentsError = ''
      properties.appointments = []
      properties.myListings = []
      properties.reviewQueue = []
      properties.loaded = false
      const requests = useRequestStore()
      requests.items = []
      requests.loaded = false
      requests.error = ''
      const payments = usePaymentStore()
      payments.items = []
      payments.activity = []
      payments.loaded = false
      payments.error = ''
      const credentials = useCredentialStore()
      credentials.clearLocalEvidenceUrls()
      credentials.items = []
      credentials.error = ''
      const checks = useIdCheckStore()
      checks.items = []
      checks.error = ''
      useProfileStore().items = {}
      const offers = useOfferStore()
      offers.items = []
      offers.loaded = false
      offers.error = ''
      useReservationStore().clear()
      const messages = useMessageStore()
      messages.threads = []
      messages.contacts = []
      messages.loaded = false
      messages.error = ''
      const notifications = useNotifyStore()
      notifications.items = []
      notifications.error = ''
      useFinancingStore().clear()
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
