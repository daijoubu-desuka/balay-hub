const apiBase = process.env.NUXT_PUBLIC_API_BASE || 'https://bahayhub-backend-zj5f.onrender.com/api'

async function getAgentRoutes() {
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/agents?limit=50&page=1`)
    if (!response.ok) throw new Error(`Agent directory returned ${response.status}.`)
    const payload = await response.json() as { data?: Array<{ slug?: string }> }
    return (payload.data ?? [])
      .filter((agent): agent is { slug: string } => typeof agent.slug === 'string' && !!agent.slug)
      .map(agent => `/agents/${agent.slug}`)
  } catch (error) {
    console.warn('[prerender] Could not fetch agent profile routes:', error)
    return []
  }
}

export default defineNuxtConfig(async () => {
  const agentRoutes = await getAgentRoutes()
  return {
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  runtimeConfig: {
    public: {
      apiBase
    }
  },

  modules: ['@pinia/nuxt'],
  pinia: { storesDirs: ['./stores/**'] },

  experimental: { appManifest: false },

  routeRules: {
    '/login': { ssr: false },
    '/signup': { ssr: false },
    '/account': { ssr: false },
    '/agent': { ssr: false },
    '/admin': { ssr: false },
    '/messages': { ssr: false },
    '/agents': { ssr: false },
    '/agents/**': { ssr: false }
  },

  nitro: {
    compressPublicAssets: true,
    prerender: {
      routes: ['/', '/browse', '/agents', ...agentRoutes],
      // Exclude query-based search URLs from static prerendering.
      ignore: [
        (route) => route.includes('?q=')
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  app: {
    baseURL: '/balay-hub/',

    head: {
      htmlAttrs: { lang: 'en' },
      title: 'BahayHub | Butuan City Real Estate',
      meta: [
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1'
        },
        {
          name: 'description',
          content: 'Browse houses, condominiums, commercial spaces and new developments in Butuan City.'
        },
        { property: 'og:site_name', content: 'BahayHub' },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'BahayHub | Butuan City Real Estate' },
        { property: 'og:description', content: 'Browse houses, condominiums, commercial spaces and new developments in Butuan City.' },
        { name: 'twitter:card', content: 'summary' },
        {
          name: 'theme-color',
          content: '#0b2a4a'
        }
      ],
      link: [
        {
          rel: 'icon',
          type: 'image/svg+xml',
          href: '/balay-hub/favicon.svg'
        },
        {
          rel: 'preconnect',
          href: 'https://fonts.googleapis.com'
        },
        {
          rel: 'preconnect',
          href: 'https://fonts.gstatic.com',
          crossorigin: ''
        },
        {
          rel: 'preconnect',
          href: 'https://images.unsplash.com',
          crossorigin: ''
        },
      ]
    },

    pageTransition: { name: 'page', mode: 'out-in' },
    layoutTransition: { name: 'page', mode: 'out-in' }
  }
  }
})
// FRONTEND FILE GUIDE:
// Nuxt configuration: API base URL, modules, route rules, prerender routes,
// global CSS, page metadata, transitions, and public app settings.

