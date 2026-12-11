export function useFace() {
  const profiles = useProfileStore()
  const creds = useCredentialStore()
  return (id?: string) => (id ? profiles.of(id).photo || creds.of(id)?.photoUrl || '' : '')
}

export function toThumb(file: File | null, max = 480): Promise<string> {
  if (!file || !file.type.startsWith('image/')) return Promise.resolve('')
  return new Promise(resolve => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.72))
    }
    img.onerror = () => { URL.revokeObjectURL(url); resolve('') }
    img.src = url
  })
}
