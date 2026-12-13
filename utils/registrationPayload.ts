export type RegistrationValue = string | number | boolean

export function buildRegistrationPayload(
  fields: Record<string, RegistrationValue>,
  files: Record<string, File | null>
): FormData {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.set(name, String(value))
  for (const [name, file] of Object.entries(files)) {
    if (file) body.set(name, file)
  }
  return body
}
