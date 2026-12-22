import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages, ApiError } from '~/utils/api'
import type { PrcForm } from '~/composables/useValidators'
import {
  deleteDemoAgentEvidence,
  getDemoAgentEvidence,
  loadDemoAgentEvidence,
  saveDemoAgentEvidence,
  updateDemoAgentEvidenceStatus,
  type DemoAgentEvidenceRecord
} from '~/utils/demoAgentEvidence'

export type PrcStatus = 'Pending review' | 'Verified' | 'Rejected' | 'Expired'
export interface CredentialFile { label: string; name: string; url?: string; type?: string; localDemo?: boolean }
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
  photoMimeType?: string
  localDemoEvidence?: boolean
  licenseLocalDemo?: boolean
  photoLocalDemo?: boolean
}

interface ApiDocument {
  kind: string
  label: string
  fileName: string
  mimeType: string
  url?: string | null
  fileUrl?: string | null
  downloadUrl?: string | null
  signedUrl?: string | null
  documentUrl?: string | null
  publicUrl?: string | null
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

function resolveDocumentUrl(document?: ApiDocument): string | undefined {
  if (!document) return undefined
  const raw = (
    document.url
    || document.fileUrl
    || document.downloadUrl
    || document.signedUrl
    || document.documentUrl
    || document.publicUrl
    || ''
  ).trim()
  if (!raw) return undefined
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw
  try {
    const apiBase = String(useRuntimeConfig().public.apiBase || '')
    if (!apiBase) return raw
    return new URL(raw, new URL(apiBase).origin).toString()
  } catch {
    return raw
  }
}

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
      url: resolveDocumentUrl(document),
      type: document.mimeType
    })),
    licenseUrl: resolveDocumentUrl(license),
    licenseMimeType: license?.mimeType,
    photoUrl: resolveDocumentUrl(photo),
    photoMimeType: photo?.mimeType
  }
}

const localEvidenceUrls = new Map<string, string[]>()

function revokeLocalEvidenceUrls(agentId?: string) {
  const entries = agentId ? [[agentId, localEvidenceUrls.get(agentId) || []] as const] : [...localEvidenceUrls.entries()]
  for (const [id, urls] of entries) {
    for (const url of urls) URL.revokeObjectURL(url)
    localEvidenceUrls.delete(id)
  }
}

function mapDemoCredential(record: DemoAgentEvidenceRecord): Credential {
  const files = record.files.map(file => ({
    key: file.key,
    label: file.label,
    name: file.name,
    type: file.type,
    url: URL.createObjectURL(file.blob)
  }))
  localEvidenceUrls.set(record.agentId, files.map(file => file.url))
  const license = files.find(file => file.key === 'license')
  const photo = files.find(file => file.key === 'photo')

  return {
    agentId: record.agentId,
    fullName: record.fullName,
    prcLicenseNo: record.prcLicenseNo,
    licenseType: record.licenseType,
    expiryDate: record.expiryDate,
    document: record.document,
    status: record.status,
    rejectionReason: record.rejectionReason,
    reviewedAt: record.reviewedAt,
    years: record.years,
    areas: record.areas,
    broker: record.broker,
    tin: record.tin,
    files: files.filter(file => file.key !== 'license').map(({ key: _key, ...file }) => ({ ...file, localDemo: true })),
    licenseUrl: license?.url,
    licenseMimeType: license?.type,
    photoUrl: photo?.url,
    photoMimeType: photo?.type,
    localDemoEvidence: true,
    licenseLocalDemo: !!license,
    photoLocalDemo: !!photo
  }
}

function normalizeDocLabel(label: string) {
  const lower = label.trim().toLowerCase().replace(/\u00d7/g, 'x')
  if (lower.includes('government') || lower.includes('gov')) return 'gov_id'
  if (lower.includes('resume') || lower.includes('cv')) return 'resume'
  if (lower.includes('nbi') || lower.includes('police') || lower.includes('clearance')) return 'nbi'
  if (lower.includes('2x2') || lower === 'photo') return 'photo'
  if (lower.includes('ptr') || lower.includes('tax receipt')) return 'ptr'
  if (lower.includes('cpd')) return 'cpd'
  if (lower.includes('organization') || lower.includes('membership')) return 'org'
  if (lower.includes('prc') || lower.includes('license')) return 'license'
  return lower
}

function mergeLocalEvidence(serverCredentials: Credential[], records: DemoAgentEvidenceRecord[]): Credential[] {
  if (import.meta.client) revokeLocalEvidenceUrls()
  const merged = [...serverCredentials]
  for (const record of records) {
    const local = mapDemoCredential(record)
    const index = merged.findIndex(credential => credential.agentId === local.agentId)
    if (index < 0) {
      merged.push(local)
      continue
    }

    const current = merged[index]
    const filesByKey = new Map(current.files.map(file => [normalizeDocLabel(file.label), file]))
    let usedLocalFile = false
    for (const file of local.files) {
      const key = normalizeDocLabel(file.label)
      const existing = filesByKey.get(key)
      if (!existing?.url) {
        filesByKey.set(key, {
          ...existing,
          ...file,
          label: existing?.label || file.label
        })
        usedLocalFile = true
      }
    }
    const licenseUrl = current.licenseUrl || local.licenseUrl
    const photoUrl = current.photoUrl || local.photoUrl
    const licenseLocal = !current.licenseUrl && !!local.licenseUrl
    const photoLocal = !current.photoUrl && !!local.photoUrl
    merged[index] = {
      ...current,
      document: current.licenseUrl ? current.document : local.document,
      files: [...filesByKey.values()],
      licenseUrl,
      licenseMimeType: current.licenseMimeType || local.licenseMimeType,
      photoUrl,
      photoMimeType: current.photoMimeType || local.photoMimeType,
      localDemoEvidence: usedLocalFile || licenseLocal || photoLocal,
      licenseLocalDemo: licenseLocal,
      photoLocalDemo: photoLocal
    }
  }
  return merged
}

export type CredentialReviewResult =
  | { mode: 'server'; warning?: string }
  | { mode: 'local-only'; serverError: string }

export const useCredentialStore = defineStore('credentials', {
  state: () => ({ items: [] as Credential[], error: '' }),
  getters: {
    of: s => (agentId: string) => s.items.find(c => c.agentId === agentId),
    isVerifiedName: s => (name: string) => s.items.some(c => c.fullName === name && c.status === 'Verified' && c.expiryDate >= today()),
    isVerified: s => (agentId: string) => s.items.some(c => c.agentId === agentId && c.status === 'Verified' && c.expiryDate >= today()),
    pendingCredentialsCount: s => s.items.filter(c => c.status === 'Pending review').length
  },
  actions: {
    clearLocalEvidenceUrls() {
      revokeLocalEvidenceUrls()
    },
    async removeLocalEvidence(agentId: string) {
      await deleteDemoAgentEvidence(agentId)
      revokeLocalEvidenceUrls(agentId)
      this.items = this.items.map(credential => {
        if (credential.agentId !== agentId) return credential
        return {
          ...credential,
          files: credential.files.filter(file => !file.localDemo),
          licenseUrl: credential.licenseLocalDemo ? undefined : credential.licenseUrl,
          licenseMimeType: credential.licenseLocalDemo ? undefined : credential.licenseMimeType,
          photoUrl: credential.photoLocalDemo ? undefined : credential.photoUrl,
          photoMimeType: credential.photoLocalDemo ? undefined : credential.photoMimeType,
          localDemoEvidence: false,
          licenseLocalDemo: false,
          photoLocalDemo: false
        }
      })
    },
    async loadMine(token: string) {
      try {
        const record = await apiRequest<ApiCredential>('/verification/agent/me', { token })
        const userId = useAuthStore().user?.id
        const local = import.meta.client && userId
          ? (await loadDemoAgentEvidence()).filter(application => application.agentId === userId)
          : []
        this.items = mergeLocalEvidence([mapCredential(record)], local)
        this.error = ''
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          const userId = useAuthStore().user?.id
          const local = import.meta.client && userId
            ? (await loadDemoAgentEvidence()).filter(application => application.agentId === userId)
            : []
          this.items = mergeLocalEvidence([], local)
          this.error = ''
          return
        }
        this.error = error instanceof Error ? error.message : 'Your verification status could not be loaded.'
        throw error
      }
    },
    async loadQueue(token: string) {
      let serverCredentials: Credential[]
      try {
        const records = await apiRequestAllPages<ApiCredential>(page => `/verification/agents?limit=50&page=${page}`, { token }, 50)
        serverCredentials = records.map(mapCredential)
      } catch (error) {
        const local = import.meta.client ? await loadDemoAgentEvidence() : []
        this.items = mergeLocalEvidence([], local)
        throw error
      }
      const local = import.meta.client ? await loadDemoAgentEvidence() : []
      this.items = mergeLocalEvidence(serverCredentials, local)
      this.error = ''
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
      const user = useAuthStore().user
      if (import.meta.client && user) {
        try {
          await saveDemoAgentEvidence({
            agentId: user.id,
            fullName: user.name,
            verification: {
              prcLicenseNo: form.no,
              licenseType: form.type,
              expiryDate: form.expiry,
              yearsExperience: Number(form.years) || 0,
              areasServed: form.areas.trim(),
              supervisingBroker: form.type === 'Salesperson' ? form.broker.trim() : '',
              tin: form.tin.replace(/\D/g, '')
            },
            files: {
              license: form.file,
              gov_id: form.docs.govId,
              resume: form.docs.resume,
              nbi: form.docs.nbi,
              photo: form.docs.photo,
              ptr: form.docs.ptr,
              cpd: form.docs.cpd,
              org: form.docs.org
            }
          })
        } catch {
          // Non-fatal: server submission already succeeded
        }
      }
      const local = import.meta.client && user
        ? (await loadDemoAgentEvidence().catch(() => [])).filter(application => application.agentId === user.id)
        : []
      this.items = mergeLocalEvidence([mapCredential(record)], local)
    },
    async review(agentId: string, approved: boolean, reason: string, token: string): Promise<CredentialReviewResult> {
      const status = approved ? 'Verified' : 'Rejected'
      const hadLocalEvidence = this.items.some(item => item.agentId === agentId && item.localDemoEvidence)
      let record: ApiCredential
      try {
        record = await apiRequest<ApiCredential>(`/verification/agents/${encodeURIComponent(agentId)}`, {
          method: 'PATCH',
          token,
          body: { decision: approved ? 'verified' : 'rejected', ...(approved ? {} : { reason }) }
        })
      } catch (error) {
        const serverError = error instanceof Error ? error.message : 'The server review request failed.'
        const localRecord = import.meta.client ? await getDemoAgentEvidence(agentId) : undefined
        if (!localRecord) throw error
        try {
          await updateDemoAgentEvidenceStatus(agentId, status, approved ? '' : reason)
        } catch (localError) {
          const message = localError instanceof Error ? localError.message : 'The local review could not be saved.'
          throw new Error(`Server review failed: ${serverError} Local review failed: ${message}`)
        }
        this.items = this.items.map(item => item.agentId === agentId
          ? { ...item, status, rejectionReason: approved ? '' : reason, reviewedAt: new Date().toISOString() }
          : item)
        this.error = `Server review failed. Updated locally: ${serverError}`
        return { mode: 'local-only', serverError }
      }

      const mapped = mapCredential(record)
      let warning: string | undefined
      if (hadLocalEvidence) {
        try {
          await updateDemoAgentEvidenceStatus(agentId, status, approved ? '' : reason)
        } catch (error) {
          warning = error instanceof Error ? error.message : 'The local file copy status could not be updated.'
          this.error = `The server review succeeded, but the local file copy could not be updated: ${warning}`
        }
      }
      const local = import.meta.client
        ? (await loadDemoAgentEvidence().catch(() => [])).filter(application => application.agentId === agentId)
        : []
      const [merged] = local.length ? mergeLocalEvidence([mapped], local) : [mapped]
      const index = this.items.findIndex(item => item.agentId === agentId)
      if (index < 0) this.items.unshift(merged)
      else this.items[index] = merged
      return { mode: 'server', warning }
    }
  }
})
