export interface DemoEvidenceFile {
  key: string
  label: string
  name: string
  type: string
  blob: Blob
}

export interface DemoAgentEvidenceRecord {
  agentId: string
  fullName: string
  prcLicenseNo: string
  licenseType: 'Real Estate Broker' | 'Salesperson'
  expiryDate: string
  document: string
  years: number
  areas: string
  broker: string
  tin: string
  status: 'Pending review' | 'Verified' | 'Rejected'
  rejectionReason: string
  reviewedAt: string
  files: DemoEvidenceFile[]
  createdAt: string
}

interface DemoAgentEvidenceInput {
  agentId: string
  fullName: string
  verification: Record<string, string | number | boolean>
  files: Record<string, File | null>
}

const DATABASE_NAME = 'bahayhub-agent-evidence-demo'
const STORE_NAME = 'applications'
const evidenceLabels: Record<string, string> = {
  license: 'PRC license',
  gov_id: 'Government-issued ID',
  resume: 'Resume / CV',
  nbi: 'NBI or police clearance',
  photo: '2x2 photo',
  ptr: 'Professional Tax Receipt (PTR)',
  cpd: 'CPD certificate',
  org: 'Organization membership'
}

export function createDemoAgentEvidenceRecord(input: DemoAgentEvidenceInput): DemoAgentEvidenceRecord {
  const field = (name: string) => String(input.verification[name] ?? '')
  const licenseType = field('licenseType')
  const files = Object.entries(input.files)
    .filter((entry): entry is [string, File] => entry[1] instanceof Blob)
    .map(([key, file]) => ({
      key,
      label: evidenceLabels[key] || key,
      name: file.name,
      type: file.type,
      blob: file
    }))
  const license = files.find(file => file.key === 'license')

  if (!input.agentId || !license) {
    throw new Error('A local demo application requires an agent ID and PRC license file.')
  }

  return {
    agentId: input.agentId,
    fullName: input.fullName,
    prcLicenseNo: field('prcLicenseNo'),
    licenseType: licenseType === 'Salesperson' ? 'Salesperson' : 'Real Estate Broker',
    expiryDate: field('expiryDate'),
    document: license.name,
    years: Number(field('yearsExperience')) || 0,
    areas: field('areasServed'),
    broker: field('supervisingBroker'),
    tin: field('tin').replace(/\D/g, '').slice(-4),
    status: 'Pending review',
    rejectionReason: '',
    reviewedAt: '',
    files,
    createdAt: new Date().toISOString()
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('This browser does not support local demo document storage.'))
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'agentId' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('The local demo evidence database could not be opened.'))
    request.onblocked = () => reject(new Error('The local demo evidence database is blocked by another tab.'))
  })
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode)
    const request = run(transaction.objectStore(STORE_NAME))
    let result: T
    let settled = false
    const fail = (error: unknown) => {
      if (settled) return
      settled = true
      database.close()
      reject(error instanceof Error ? error : new Error('The local demo evidence request failed.'))
    }

    request.onsuccess = () => { result = request.result }
    request.onerror = () => fail(request.error || new Error('The local demo evidence request failed.'))
    transaction.oncomplete = () => {
      if (settled) return
      settled = true
      database.close()
      resolve(result)
    }
    transaction.onerror = () => fail(transaction.error || new Error('The local demo evidence transaction failed.'))
    transaction.onabort = () => fail(transaction.error || new Error('The local demo evidence transaction was aborted.'))
  }))
}

export async function saveDemoAgentEvidence(input: DemoAgentEvidenceInput): Promise<void> {
  const record = createDemoAgentEvidenceRecord(input)
  await runTransaction('readwrite', store => store.put(record))
}

export async function loadDemoAgentEvidence(): Promise<DemoAgentEvidenceRecord[]> {
  return runTransaction('readonly', store => store.getAll())
}

export async function getDemoAgentEvidence(agentId: string): Promise<DemoAgentEvidenceRecord | undefined> {
  return runTransaction('readonly', store => store.get(agentId))
}

export async function updateDemoAgentEvidenceStatus(
  agentId: string,
  status: DemoAgentEvidenceRecord['status'],
  rejectionReason = ''
): Promise<boolean> {
  return openDatabase().then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.get(agentId)
    let found = false
    request.onsuccess = () => {
      const record = request.result as DemoAgentEvidenceRecord | undefined
      if (!record) return
      found = true
      record.status = status
      record.rejectionReason = rejectionReason
      record.reviewedAt = new Date().toISOString()
      store.put(record)
    }
    request.onerror = () => reject(request.error || new Error('The local demo application could not be read.'))
    transaction.oncomplete = () => { database.close(); resolve(found) }
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error('The local demo review could not be saved.')) }
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error('The local demo review was aborted.')) }
  }))
}

export async function deleteDemoAgentEvidence(agentId: string): Promise<void> {
  await runTransaction('readwrite', store => store.delete(agentId))
}
