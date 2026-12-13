import { nextReconnectDelay } from '~/utils/notificationState'
import { apiRequest } from '~/utils/api'

export type NotificationConnectionStatus = 'stopped' | 'connecting' | 'connected' | 'reconnecting'

export function useNotificationStream(onNotification: () => Promise<void>) {
  const status = ref<NotificationConnectionStatus>('stopped')
  let controller: AbortController | undefined
  let generation = 0

  async function connect(token: string, currentGeneration: number) {
    let attempt = 0
    while (currentGeneration === generation && token) {
      status.value = attempt === 0 ? 'connecting' : 'reconnecting'
      const connection = new AbortController()
      controller = connection
      let stableTimer: ReturnType<typeof setTimeout> | undefined
      try {
        const config = useRuntimeConfig()
        const base = String(config.public.apiBase).replace(/\/$/, '')
        const currentToken = useAuthStore().accessToken || token
        const ticketPayload = await apiRequest<{ ticket: string }>('/events/ticket', {
          method: 'POST',
          token: currentToken
        })
        if (currentGeneration !== generation) return
        if (!ticketPayload.ticket) throw new Error('The notification stream did not provide a connection ticket.')

        const response = await fetch(`${base}/events?ticket=${encodeURIComponent(ticketPayload.ticket)}`, {
          headers: { Accept: 'text/event-stream' },
          credentials: 'include',
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
          signal: connection.signal
        })
        if (!response.ok || !response.body) {
          throw new Error(`Notification stream unavailable (${response.status}).`)
        }

        status.value = 'connected'
        stableTimer = setTimeout(() => { attempt = 0 }, 30_000)
        await consumeEvents(response.body, connection.signal, async () => {
          if (currentGeneration === generation) await onNotification()
        })
        if (stableTimer) clearTimeout(stableTimer)
        if (currentGeneration === generation) throw new Error('The notification stream ended.')
      } catch {
        if (stableTimer) clearTimeout(stableTimer)
        if (currentGeneration !== generation || connection.signal.aborted) return
        status.value = 'reconnecting'
        await waitForRetry(nextReconnectDelay(attempt), connection.signal)
        attempt += 1
      }
    }
  }

  function start(token: string) {
    stop()
    if (!token || import.meta.server) return
    generation += 1
    void connect(token, generation)
  }

  function stop() {
    generation += 1
    controller?.abort()
    controller = undefined
    status.value = 'stopped'
  }

  onBeforeUnmount(stop)
  return { status, start, stop }
}

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve()
      return
    }
    const finish = () => {
      clearTimeout(timeout)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timeout = setTimeout(finish, delay)
    signal.addEventListener('abort', finish, { once: true })
  })
}

async function consumeEvents(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  onEvent: () => Promise<void>
) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read()
      if (done) return
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
      let boundary = buffer.indexOf('\n\n')
      while (boundary >= 0) {
        const frame = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        if (frame.split('\n').some(line => line.startsWith('data:'))) await onEvent()
        boundary = buffer.indexOf('\n\n')
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}
