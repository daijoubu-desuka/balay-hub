export function unsplashSrcset(source: string | null | undefined, widths: readonly number[]): string | undefined {
  if (typeof source !== 'string' || !source.startsWith('https://images.unsplash.com/')) return undefined

  const image = new URL(source)
  const requestedQuality = Number(image.searchParams.get('q'))
  const quality = Number.isFinite(requestedQuality) && requestedQuality > 0
    ? Math.min(requestedQuality, 60)
    : 60

  return widths.map(width => {
    const candidate = new URL(image)
    candidate.searchParams.set('w', String(width))
    candidate.searchParams.set('q', String(quality))
    return `${candidate.href} ${width}w`
  }).join(', ')
}
