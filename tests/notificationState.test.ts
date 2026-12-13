import assert from 'node:assert/strict'
import test from 'node:test'
import {
  countUnread,
  markAllNotificationsRead,
  markNotificationRead,
  mergeNotifications,
  nextReconnectDelay
} from '../utils/notificationState.ts'

const original = [
  { id: '2', read: false, title: 'Second' },
  { id: '1', read: false, title: 'First' }
]

test('merges refreshed notifications by ID without duplicating and updates read state', () => {
  const refreshed = mergeNotifications(original, [
    { id: '3', read: false, title: 'Newest' },
    { id: '2', read: true, title: 'Second' }
  ])
  assert.deepEqual(refreshed.map(notice => notice.id), ['3', '2', '1'])
  assert.equal(refreshed[1].read, true)
  assert.equal(countUnread(refreshed), 2)
})

test('supports individual and all-read state changes', () => {
  const oneRead = markNotificationRead(original, '2')
  assert.equal(oneRead[0].read, true)
  assert.equal(oneRead[1].read, false)
  assert.equal(countUnread(markAllNotificationsRead(oneRead)), 0)
})

test('uses bounded exponential retry delays for the SSE connection', () => {
  assert.deepEqual([0, 1, 2, 6, 12].map(nextReconnectDelay), [1_000, 2_000, 4_000, 30_000, 30_000])
})
