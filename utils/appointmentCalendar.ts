export interface CalendarDay {
  date: string
  day: number
  inMonth: boolean
}

export function calendarDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function calendarDays(year: number, monthIndex: number): CalendarDay[] {
  if (!Number.isInteger(year) || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    throw new RangeError('Calendar year and month must be valid integers.')
  }

  const firstDay = new Date(year, monthIndex, 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const dayCount = new Date(year, monthIndex + 1, 0).getDate()
  const cellCount = Math.ceil((mondayOffset + dayCount) / 7) * 7

  return Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(year, monthIndex, index - mondayOffset + 1)
    return {
      date: calendarDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex
    }
  })
}
