export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: Array<{ field: string; message: string }> = []
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ApiEnvelope<T> {
  success: boolean
  data: T
  message?: string
  error?: string | {
    message?: string | string[]
    details?: Array<{ field: string; message: string }>
  }
}

export interface ApiRequestOptions {
  method?: string
  token?: string
  body?: unknown
}

let refreshInFlight: Promise<void> | null = null

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  retryUnauthorized = true
): Promise<T> {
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

  if (response.status === 401 && retryUnauthorized && options.token && path !== '/auth/refresh') {
    const auth = useAuthStore()
    if (auth.accessToken === options.token && auth.refreshToken) {
      if (!refreshInFlight) {
        refreshInFlight = auth.refreshSession()
      }
      try {
        await refreshInFlight
      } catch (error) {
        auth.clearSession()
        throw error
      } finally {
        refreshInFlight = null
      }
      if (auth.accessToken && auth.accessToken !== options.token) {
        return apiRequest<T>(path, { ...options, token: auth.accessToken }, false)
      }
    }
  }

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
    const details = typeof detail === 'object' && Array.isArray(detail.details) ? detail.details : []
    const message = typeof detail === 'string'
      ? detail
      : Array.isArray(detail?.message)
        ? detail.message.join(', ')
        : detail?.message || envelope.message
    throw new ApiError(message || `Request failed (${response.status}).`, response.status, details)
  }

  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    const envelope = payload as ApiEnvelope<T>
    if (!envelope.success) {
      const detail = envelope.error
      const details = typeof detail === 'object' && Array.isArray(detail.details) ? detail.details : []
      const message = typeof detail === 'string'
        ? detail
        : Array.isArray(detail?.message)
          ? detail.message.join(', ')
          : detail?.message || envelope.message
      throw new ApiError(message || 'The API rejected the request.', response.status, details)
    }
    return envelope.data
  }

  return payload as T
}

export async function apiRequestAllPages<T>(
  pathForPage: (page: number) => string,
  options: ApiRequestOptions = {},
  pageSize = 50
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new Error('The API page size must be a positive integer.')
  }

  const items: T[] = []
  for (let page = 1; page <= 1000; page++) {
    const batch = await apiRequest<T[]>(pathForPage(page), options)
    if (!Array.isArray(batch)) {
      throw new ApiError('The API returned an invalid paginated response.', 200)
    }
    items.push(...batch)
    if (batch.length < pageSize) return items
  }

  throw new ApiError('The API pagination exceeded the supported page limit.', 200)
}
