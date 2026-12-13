export function splitProfileName(value: string): { firstName: string; lastName: string } | null {
  const parts = value.trim().split(/\s+/).filter(Boolean)
  if (parts.length < 2) return null
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1]
  }
}
