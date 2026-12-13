export function normalizeNumberInput(value: string): string {
  const numeric = value.replace(/[^\d.]/g, '')
  const decimalIndex = numeric.indexOf('.')
  if (decimalIndex < 0) return numeric
  return numeric.slice(0, decimalIndex + 1) + numeric.slice(decimalIndex + 1).replace(/\./g, '')
}

export function formatNumberInputWhileEditing(value: string): string {
  const normalized = normalizeNumberInput(value)
  if (!normalized) return ''
  const decimalIndex = normalized.indexOf('.')
  const whole = decimalIndex < 0 ? normalized : normalized.slice(0, decimalIndex)
  const fraction = decimalIndex < 0 ? '' : normalized.slice(decimalIndex + 1)
  const groupedWhole = whole
    ? Number(whole).toLocaleString('en-PH', { maximumFractionDigits: 0 })
    : decimalIndex >= 0 ? '' : '0'
  return decimalIndex < 0 ? groupedWhole : `${groupedWhole}.${fraction}`
}

export function formatGroupedNumber(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const raw = String(value).replace(/,/g, '')
  const numeric = Number(raw)
  if (!Number.isFinite(numeric)) return String(value)
  return new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 }).format(numeric)
}
