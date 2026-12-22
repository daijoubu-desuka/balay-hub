import { defineStore } from 'pinia'
import type { BuyerForm } from '~/composables/useValidators'
import { apiRequest, apiRequestAllPages, ApiError } from '~/utils/api'

export type IdStatus = 'Pending review' | 'Verified' | 'Rejected'
export interface IdCheck {
  userId: string
  fullName: string
  phone: string
  idType: string
  idLast4: string
  idPhoto: string
  idPhotoUrl: string
  status: IdStatus
  rejectionReason: string
  reviewedAt: string
}

interface ApiIdCheck {
  userId: number
  fullName: string
  phone: string
  idType: string
  idLast4: string
  fileName?: string | null
  url?: string | null
  fileUrl?: string | null
  downloadUrl?: string | null
  signedUrl?: string | null
  documentUrl?: string | null
  publicUrl?: string | null
  status: string
  rejectionReason?: string | null
  reviewedAt?: string | null
}

function resolveIdPhotoUrl(record: ApiIdCheck): string {
  const raw = (
    record.url
    || record.fileUrl
    || record.downloadUrl
    || record.signedUrl
    || record.documentUrl
    || record.publicUrl
    || ''
  ).trim()
  if (!raw) return ''
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw
  try {
    const apiBase = String(useRuntimeConfig().public.apiBase || '')
    if (!apiBase) return raw
    return new URL(raw, new URL(apiBase).origin).toString()
  } catch {
    return raw
  }
}

const mapStatus = (status: string): IdStatus => status === 'verified'
  ? 'Verified'
  : status === 'rejected'
    ? 'Rejected'
    : 'Pending review'

const mapCheck = (record: ApiIdCheck): IdCheck => ({
  userId: String(record.userId),
  fullName: record.fullName,
  phone: record.phone,
  idType: record.idType,
  idLast4: record.idLast4,
  idPhoto: record.fileName || '',
  idPhotoUrl: resolveIdPhotoUrl(record),
  status: mapStatus(record.status),
  rejectionReason: record.rejectionReason || '',
  reviewedAt: record.reviewedAt || ''
})

export const useIdCheckStore = defineStore('idchecks', {
  state: () => ({ items: [] as IdCheck[], error: '' }),
  getters: {
    of: s => (id: string) => s.items.find(c => c.userId === id),
    isVerified: s => (id: string) => s.items.some(c => c.userId === id && c.status === 'Verified'),
    pendingIdChecksCount: s => s.items.filter(c => c.status === 'Pending review').length
  },
  actions: {
    async loadMine(token: string) {
      try {
        const record = await apiRequest<ApiIdCheck>('/verification/buyer/me', { token })
        this.items = [mapCheck(record)]
        this.error = ''
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          this.items = []
          this.error = ''
          return
        }
        this.error = error instanceof Error ? error.message : 'Your identity status could not be loaded.'
        throw error
      }
    },
    async loadQueue(token: string) {
      const records = await apiRequestAllPages<ApiIdCheck>(page => `/verification/buyers?limit=50&page=${page}`, { token }, 50)
      this.items = records.map(mapCheck)
    },
    async submit(form: BuyerForm, token: string) {
      const body = new FormData()
      body.set('phone', form.phone.replace(/[\s-]/g, ''))
      body.set('idType', form.idType)
      body.set('idNumber', form.idNumber.replace(/[\s-]/g, ''))
      body.set('idConsent', 'true')
      body.set('idPhoto', form.idPhoto!)
      const record = await apiRequest<ApiIdCheck>('/verification/buyer/me', { method: 'PUT', token, body })
      this.items = [mapCheck(record)]
    },
    async review(userId: string, approved: boolean, reason: string, token: string) {
      const record = await apiRequest<ApiIdCheck>(`/verification/buyers/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        token,
        body: { decision: approved ? 'verified' : 'rejected', ...(approved ? {} : { reason }) }
      })
      const mapped = mapCheck(record)
      const index = this.items.findIndex(item => item.userId === userId)
      if (index < 0) this.items.unshift(mapped)
      else this.items[index] = mapped
    }
  }
})
