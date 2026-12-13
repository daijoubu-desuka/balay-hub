export interface NotificationItem {
  id: string
  read: boolean
  [key: string]: unknown
}

export function mergeNotifications<T extends NotificationItem>(
  current: T[],
  incoming: T[],
  limit = 60
): T[] {
  const merged = new Map<string, T>()
  for (const notice of incoming) merged.set(notice.id, notice)
  for (const notice of current) {
    if (!merged.has(notice.id)) merged.set(notice.id, notice)
  }
  return [...merged.values()].slice(0, limit)
}

export function countUnread(notices: NotificationItem[]): number {
  return notices.reduce((count, notice) => count + (notice.read ? 0 : 1), 0)
}

export function markNotificationRead<T extends NotificationItem>(notices: T[], id: string): T[] {
  return notices.map(notice => notice.id === id ? { ...notice, read: true } : notice)
}

export function markAllNotificationsRead<T extends NotificationItem>(notices: T[]): T[] {
  return notices.map(notice => notice.read ? notice : { ...notice, read: true })
}

export function nextReconnectDelay(attempt: number): number {
  const boundedAttempt = Math.max(0, Math.min(attempt, 6))
  return Math.min(30_000, 1_000 * 2 ** boundedAttempt)
}
