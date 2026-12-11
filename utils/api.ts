export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ApiEnvelope<T> {
  success: boolean
  data: T
  message?: string
  error?: string | { message?: string | string[] }
}

export interface ApiRequestOptions {
  method?: string
  token?: string
  body?: unknown
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const config = useRuntimeConfig()
  const base = String(config.public.apiBase).replace(/\/$/, '')
  const headers: Record<string, string> = {}
  let body: BodyInit | undefined

  if (options.token) headers.Authorization = `Bearer ${options.token}`
  if (options.body instanceof FormData) {
    body = options.body
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  const response = await fetch(`${base}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body,
    credentials: 'include'
  })

  if (response.status === 204) return undefined as T

  let payload: ApiEnvelope<T> | T
  try {
    payload = await response.json() as ApiEnvelope<T> | T
  } catch {
    throw new ApiError(`The API returned an unreadable response (${response.status}).`, response.status)
  }

  if (!response.ok) {
    const envelope = payload as ApiEnvelope<T>
    const detail = envelope.error
    const message = typeof detail === 'string'
      ? detail
      : Array.isArray(detail?.message)
        ? detail.message.join(', ')
        : detail?.message || envelope.message
    throw new ApiError(message || `Request failed (${response.status}).`, response.status)
  }

  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    const envelope = payload as ApiEnvelope<T>
    if (!envelope.success) {
      const detail = envelope.error
      const message = typeof detail === 'string'
        ? detail
        : Array.isArray(detail?.message)
          ? detail.message.join(', ')
          : detail?.message || envelope.message
      throw new ApiError(message || 'The API rejected the request.', response.status)
    }
    return envelope.data
  }

  return payload as T
}
