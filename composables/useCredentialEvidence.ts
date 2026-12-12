import type { DocKey, PrcForm } from '~/composables/useValidators'

const DB_NAME = 'bahayhub-credential-evidence'
const STORE_NAME = 'files'

export interface PrcEvidenceRefs {
  license?: string
  docs: Partial<Record<DocKey, string>>
}

interface StoredEvidence {
  id: string
  name: string
  type: string
  blob: Blob
}

function openEvidenceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'))
      return
    }

    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open browser evidence storage.'))
    request.onblocked = () => reject(new Error('Browser evidence storage is blocked by another tab.'))
  })
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save browser evidence.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Saving browser evidence was interrupted.'))
  })
}

const evidenceId = (scope: string, key: string) => `${scope}:${key}`

export async function savePrcEvidence(scope: string, form: PrcForm): Promise<PrcEvidenceRefs> {
  const files: ['license' | DocKey, File | null][] = [
    ['license', form.file],
    ...Object.entries(form.docs) as [DocKey, File | null][]
  ]
  const refs: PrcEvidenceRefs = { docs: {} }
  const db = await openEvidenceDb()

  try {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const done = transactionComplete(transaction)
    const store = transaction.objectStore(STORE_NAME)

    for (const [key, file] of files) {
      const id = evidenceId(scope, key)
      if (file) {
        store.put({ id, name: file.name, type: file.type, blob: file } satisfies StoredEvidence)
        if (key === 'license') refs.license = id
        else refs.docs[key] = id
      } else {
        store.delete(id)
      }
    }

    await done
    return refs
  } finally {
    db.close()
  }
}

export async function removePrcEvidence(refs: PrcEvidenceRefs): Promise<void> {
  const ids = [refs.license, ...Object.values(refs.docs)].filter((id): id is string => !!id)
  if (!ids.length) return

  const db = await openEvidenceDb()
  try {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const done = transactionComplete(transaction)
    const store = transaction.objectStore(STORE_NAME)
    for (const id of ids) store.delete(id)
    await done
  } finally {
    db.close()
  }
}

export async function openPrcEvidence(id: string): Promise<{ url: string; name: string; type: string }> {
  const db = await openEvidenceDb()
  try {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const done = transactionComplete(transaction)
    const request = transaction.objectStore(STORE_NAME).get(id)
    const record = await new Promise<StoredEvidence | undefined>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as StoredEvidence | undefined)
      request.onerror = () => reject(request.error ?? new Error('Could not read the selected evidence.'))
    })
    await done
    if (!record) throw new Error('This evidence file is no longer available in this browser.')
    return { url: URL.createObjectURL(record.blob), name: record.name, type: record.type || record.blob.type }
  } finally {
    db.close()
  }
}
