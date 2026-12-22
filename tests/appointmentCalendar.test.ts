import assert from 'node:assert/strict'
import test from 'node:test'
import { calendarDateKey, calendarDays } from '../utils/appointmentCalendar.ts'

test('calendar starts on Monday and includes adjacent-month dates', () => {
  const days = calendarDays(2026, 11)

  assert.equal(days[0].date, '2026-11-30')
  assert.equal(days[0].inMonth, false)
  assert.equal(days.find(day => day.date === '2026-12-01')?.inMonth, true)
  assert.equal(days[days.length - 1].date, '2027-01-03')
  assert.ok(days.length % 7 === 0)
})

test('calendar includes leap day and uses local date keys', () => {
  const days = calendarDays(2024, 1)

  assert.ok(days.some(day => day.date === '2024-02-29' && day.inMonth))
  assert.equal(calendarDateKey(new Date(2026, 0, 5)), '2026-01-05')
})

test('rejects invalid calendar months', () => {
  assert.throws(() => calendarDays(2026, 12), RangeError)
})
