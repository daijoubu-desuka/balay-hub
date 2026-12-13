const MAX_PROPERTY_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function detectPropertyImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 8
    && bytes[0] === 0x89
    && bytes[1] === 0x50
    && bytes[2] === 0x4e
    && bytes[3] === 0x47
    && bytes[4] === 0x0d
    && bytes[5] === 0x0a
    && bytes[6] === 0x1a
    && bytes[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (
    bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

export async function validatePropertyImageFile(file: Blob): Promise<string | null> {
  if (file.size > MAX_PROPERTY_IMAGE_BYTES) return 'Images must be 5 MB or smaller.'
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) return 'Choose a JPG, PNG, or WebP image.'

  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (detectPropertyImageMime(signature) !== file.type) {
    return 'The selected file is not a valid image. Renamed or unsupported files cannot be uploaded.'
  }
  return null
}
