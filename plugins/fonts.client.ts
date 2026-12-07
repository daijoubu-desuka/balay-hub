const fontStylesheet = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=optional'

export default defineNuxtPlugin(() => {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = fontStylesheet
  link.media = 'print'
  link.crossOrigin = 'anonymous'
  link.addEventListener('load', () => {
    link.media = 'all'
  }, { once: true })
  document.head.append(link)
})
