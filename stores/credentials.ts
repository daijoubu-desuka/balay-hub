import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages, ApiError } from '~/utils/api'
import type { PrcForm } from '~/composables/useValidators'

export type PrcStatus = 'Pending review' | 'Verified' | 'Rejected' | 'Expired'
export interface CredentialFile { label: string; name: string; url?: string; type?: string }
export interface Credential {
  agentId: string
  fullName: string
  prcLicenseNo: string
  licenseType: 'Real Estate Broker' | 'Salesperson'
  expiryDate: string
  document: string
  status: PrcStatus
  rejectionReason: string
  reviewedAt: string
  years: number
  areas: string
  broker: string
  tin: string
  files: CredentialFile[]
  licenseUrl?: string
  licenseMimeType?: string
  photoUrl?: string
}

interface ApiDocument {
  kind: string
  label: string
  fileName: string
  mimeType: string
  url?: string | null
}

interface ApiCredential {
  userId: number
  fullName: string
  prcLicenseNo: string
  licenseType: 'Real Estate Broker' | 'Salesperson'
  expiryDate: string
  expired: boolean
  yearsExperience: number
  areasServed: string
  supervisingBroker?: string | null
  tin?: string | null
  status: string
  rejectionReason?: string | null
  reviewedAt?: string | null
  documents: ApiDocument[]
}

const today = () => new Date().toISOString().slice(0, 10)
const statusLabel = (status: string, expired: boolean): PrcStatus => expired
  ? 'Expired'
  : status === 'verified'
    ? 'Verified'
    : status === 'rejected'
      ? 'Rejected'
      : 'Pending review'

const mapCredential = (record: ApiCredential): Credential => {
  const license = record.documents.find(document => document.kind === 'license')
  const photo = record.documents.find(document => document.kind === 'photo')
  return {
    agentId: String(record.userId),
    fullName: record.fullName,
    prcLicenseNo: record.prcLicenseNo,
    licenseType: record.licenseType,
    expiryDate: record.expiryDate,
    document: license?.fileName || 'License document',
    status: statusLabel(record.status, record.expired),
    rejectionReason: record.rejectionReason || '',
    reviewedAt: record.reviewedAt || '',
    years: record.yearsExperience,
    areas: record.areasServed,
    broker: record.supervisingBroker || '',
    tin: record.tin || '',
    files: record.documents.filter(document => document.kind !== 'license').map(document => ({
      label: document.label,
      name: document.fileName,
      url: document.url || undefined,
      type: document.mimeType
    })),
    licenseUrl: license?.url || undefined,
    licenseMimeType: license?.mimeType,
    photoUrl: photo?.url || undefined
  }
}

export const useCredentialStore = defineStore('credentials', {
  state: () => ({ items: [] as Credential[], error: '' }),
  getters: {
    of: s => (agentId: string) => s.items.find(c => c.agentId === agentId),
    isVerifiedName: s => (name: string) => s.items.some(c => c.fullName === name && c.status === 'Verified' && c.expiryDate >= today()),
    isVerified: s => (agentId: string) => s.items.some(c => c.agentId === agentId && c.status === 'Verified' && c.expiryDate >= today()),
    pendingCredentialsCount: s => s.items.filter(c => c.status === 'Pending review').length
  },
  actions: {
    async loadMine(token: string) {
      try {
        const record = await apiRequest<ApiCredential>('/verification/agent/me', { token })
        this.items = [mapCredential(record)]
        this.error = ''
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          this.items = []
          this.error = ''
          return
        }
        this.error = error instanceof Error ? error.message : 'Your verification status could not be loaded.'
        throw error
      }
    },
    async loadQueue(token: string) {
      const records = await apiRequestAllPages<ApiCredential>(page => `/verification/agents?limit=50&page=${page}`, { token }, 50)
      this.items = records.map(mapCredential)
    },
    async submit(form: PrcForm, token: string) {
      const body = new FormData()
      body.set('prcLicenseNo', form.no)
      body.set('licenseType', form.type)
      body.set('expiryDate', form.expiry)
      body.set('yearsExperience', form.years)
      body.set('areasServed', form.areas.trim())
      if (form.type === 'Salesperson') body.set('supervisingBroker', form.broker.trim())
      body.set('tin', form.tin.replace(/\D/g, ''))
      body.set('licenseConsent', String(form.consent))
      body.set('license', form.file!)
      body.set('gov_id', form.docs.govId!)
      body.set('resume', form.docs.resume!)
      body.set('nbi', form.docs.nbi!)
      body.set('photo', form.docs.photo!)
      body.set('ptr', form.docs.ptr!)
      if (form.docs.cpd) body.set('cpd', form.docs.cpd)
      if (form.docs.org) body.set('org', form.docs.org)
      const record = await apiRequest<ApiCredential>('/verification/agent/me', { method: 'PUT', token, body })
      this.items = [mapCredential(record)]
    },
    async review(agentId: string, approved: boolean, reason: string, token: string) {
      const record = await apiRequest<ApiCredential>(`/verification/agents/${encodeURIComponent(agentId)}`, {
        method: 'PATCH',
        token,
        body: { decision: approved ? 'verified' : 'rejected', ...(approved ? {} : { reason }) }
      })
      const mapped = mapCredential(record)
      const index = this.items.findIndex(item => item.agentId === agentId)
      if (index < 0) this.items.unshift(mapped)
      else this.items[index] = mapped
    }
  }
})
