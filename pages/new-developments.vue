<script setup lang="ts">
import { unsplashSrcset } from '~/utils/unsplash'
import { apiRequest } from '~/utils/api'

useHead({
  title: 'New Developments in Butuan | BahayHub',
  meta: [{ name: 'description', content: 'Explore new real estate developments in Butuan City — master-planned communities, pre-selling condos, and subdivision projects.' }]
})

const router = useRouter()
// stock photography (Unsplash); a navy panel shows if one fails to load
const U = (id: string, w = 1000) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`
const heroImage = U('photo-1600585154340-be6161a56a0c', 1800)
const heroSrcset = unsplashSrcset(heroImage, [640, 960, 1280, 1800])
const hide = (e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')

interface ApiDevelopment {
  id: number
  slug: string
  name: string
  developerName: string
  projectType: string
  stage: string
  priceFrom?: number | null
  unitsTotal: number
  phaseLabel?: string | null
  completionLabel?: string | null
  highlights: string[]
  description?: string | null
  imageUrl?: string | null
  featured: boolean
  location: string
  listedUnits: number
}

const developments = ref<ApiDevelopment[]>([])
const loading = ref(true)
const loadError = ref('')
onMounted(async () => {
  try {
    developments.value = await apiRequest<ApiDevelopment[]>('/developments?limit=50&page=1')
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : 'New developments could not be loaded.'
  } finally {
    loading.value = false
  }
})
const stats = computed(() => [
  { v: String(developments.value.length), l: 'Active projects' },
  { v: developments.value.reduce((n, d) => n + d.unitsTotal, 0).toLocaleString() + ' units', l: 'Across all phases' },
  { v: developments.value.some(d => d.priceFrom) ? `₱${(Math.min(...developments.value.flatMap(d => d.priceFrom ? [d.priceFrom] : [])) / 1_000_000).toFixed(1)}M` : '—', l: 'Starting price' },
  { v: String(developments.value.filter(d => d.stage === 'ready_for_occupancy').length), l: 'Ready for occupancy' }
])

const phases = [
  { title: 'Reservation', desc: 'Secure your unit with a reservation fee and lock in the pre-selling price.' },
  { title: 'Documentation', desc: 'Submit income documents, sign the Contract to Sell and arrange financing.' },
  { title: 'Payment', desc: 'Choose in-house, bank or Pag-IBIG financing. Monthly amortization begins.' },
  { title: 'Turnover', desc: 'Inspect the unit, transfer the title and receive your keys on completion.' }
]

const faqs = [
  { q: 'What is a pre-selling property?', a: 'Pre-selling means the development is not yet built or is still under construction. You buy at a lower price but wait for completion, typically 1 to 3 years.' },
  { q: 'Can OFWs purchase a pre-selling unit?', a: 'Yes. OFWs can use the Pag-IBIG Overseas Program or bank financing. A Special Power of Attorney is required for remote transactions.' },
  { q: 'Is a reservation fee refundable?', a: 'Reservation fees are generally non-refundable. Always read the Contract to Sell carefully before signing and paying.' },
  { q: "How do I verify a developer's license?", a: "Check the DHSUD (formerly HLURB) online portal for the developer's license to sell and the project registration." }
]

const activeFaq = ref<number | null>(0)
function browseAll() { router.push('/browse') }
function browseItem(name: string) { router.push({ path: '/browse', query: { q: name.split(' ').slice(0, 2).join(' ') } }) }
const stageLabel = (stage: string) => stage === 'ready_for_occupancy' ? 'Ready for occupancy' : stage === 'resale' ? 'Resale' : 'Pre-selling'
</script>

<template>
  <div class="ph-page">
    <section class="ph-hero">
      <img :src="heroImage" :srcset="heroSrcset" sizes="100vw" alt="" fetchpriority="high" @error="hide" />
      <div class="wrap ph-hero-in">
        <nav class="ph-crumb" aria-label="Breadcrumb"><NuxtLink to="/">Home</NuxtLink><span>/</span><span>New Developments</span></nav>
        <p class="ph-eyebrow">New developments · Butuan City</p>
        <h1>Own a piece of Butuan’s future.</h1>
        <p>Master-planned riverside communities, mid-rise executive lofts and affordable subdivisions — pre-selling and ready-for-occupancy projects shaping the city.</p>
        <div class="ph-hero-cta">
          <a href="#projects" class="btn btn-orange btn-lg">View projects</a>
          <button class="btn btn-lg ph-btn-glass" @click="browseAll">Browse all listings →</button>
        </div>
      </div>
    </section>

    <div class="wrap">
      <div class="ph-stats">
        <div v-for="s in stats" :key="s.l"><b>{{ s.v }}</b><span>{{ s.l }}</span></div>
      </div>
    </div>

    <section id="projects" class="ph-section ph-after-stats" style="scroll-margin-top:80px">
      <div class="wrap">
        <div class="ph-head">
          <div>
            <p class="ph-kicker">Featured developments</p>
            <h2>Projects open for reservation</h2>
            <p>Pre-selling and ready-for-occupancy projects across Butuan City. Prices and availability are reviewed monthly.</p>
          </div>
        </div>
        <p v-if="loadError" class="err" role="alert">{{ loadError }}</p>
        <div v-else-if="loading" class="ph-grid3"><div v-for="n in 3" :key="n" class="skeleton" style="height:420px;border-radius:20px" /></div>
        <div v-else-if="!developments.length" class="empty"><Icon name="home" /><h3>No new developments are listed</h3><p class="x-muted">Check back later for project updates.</p></div>
        <div v-else class="ph-grid3">
          <article v-for="(d, i) in developments" :key="d.id" v-reveal="i" class="ph-card">
            <div class="ph-media">
              <img :src="d.imageUrl || U('photo-1600585154340-be6161a56a0c')" :srcset="unsplashSrcset(d.imageUrl || U('photo-1600585154340-be6161a56a0c'), [320, 480, 720, 1000])" sizes="(max-width: 680px) 100vw, 50vw" :alt="`${d.name}, ${d.projectType.toLowerCase()} in ${d.location}`" loading="lazy" @error="hide" />
              <div class="ph-chips">
                <span class="ph-chip" :class="d.stage === 'ready_for_occupancy' ? 'ok' : ''">{{ stageLabel(d.stage) }}</span>
                <span v-if="d.featured" class="ph-chip hot">Featured</span>
              </div>
              <div v-if="d.priceFrom" class="ph-on-photo"><small>Units from</small><b>{{ peso(d.priceFrom) }}</b></div>
            </div>
            <div class="ph-body">
              <p class="ph-dev">{{ d.developerName }}</p>
              <h3>{{ d.name }}</h3>
              <p class="ph-loc"><Icon name="pin" />{{ d.location }}, Butuan City</p>
              <p class="ph-desc">{{ d.description || 'Project details will be updated by the developer.' }}</p>
              <dl class="ph-facts">
                <div><dt>Type</dt><dd>{{ d.projectType }}</dd></div>
                <div><dt>Units</dt><dd>{{ formatNumber(d.unitsTotal) }}</dd></div>
                <div><dt>Phase</dt><dd>{{ d.phaseLabel || stageLabel(d.stage) }}</dd></div>
                <div><dt>Completion</dt><dd>{{ d.completionLabel || 'To be announced' }}</dd></div>
              </dl>
              <ul class="ph-feats">
                <li v-for="f in d.highlights" :key="f"><Icon name="check" />{{ f }}</li>
              </ul>
              <div class="ph-foot">
                <span class="x-muted">{{ formatNumber(d.listedUnits) }} listed unit{{ d.listedUnits === 1 ? '' : 's' }}</span>
                <button class="btn btn-navy" @click="browseItem(d.name)">See listings →</button>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="ph-section tint">
      <div class="wrap">
        <div class="ph-head">
          <div>
            <p class="ph-kicker">The buying process</p>
            <h2>How pre-selling works</h2>
            <p>Four steps from reservation to key handover.</p>
          </div>
        </div>
        <ol class="ph-steps" style="list-style:none;padding:0">
          <li v-for="(p, i) in phases" :key="p.title" v-reveal="i" class="ph-step">
            <em>Step 0{{ i + 1 }}</em>
            <h4>{{ p.title }}</h4>
            <p>{{ p.desc }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section id="faq" class="ph-section">
      <div class="wrap ph-faq">
        <div class="ph-head" style="margin:0">
          <div>
            <p class="ph-kicker">Good to know</p>
            <h2>Questions buyers ask</h2>
            <p>Common questions about pre-selling and new developments in Butuan.</p>
          </div>
        </div>
        <div class="ph-faq-list">
          <div v-for="(f, i) in faqs" :key="f.q" class="ph-faq-item" :class="{ open: activeFaq === i }">
            <button class="ph-faq-q" :aria-expanded="activeFaq === i" @click="activeFaq = activeFaq === i ? null : i">
              {{ f.q }}<span aria-hidden="true">+</span>
            </button>
            <Transition name="err"><p v-if="activeFaq === i" class="ph-faq-a">{{ f.a }}</p></Transition>
          </div>
        </div>
      </div>
    </section>

    <section class="ph-cta">
      <img :src="U('photo-1600607687939-ce8a6c25118c', 1800)" alt="" loading="lazy" @error="hide" />
      <div class="wrap ph-cta-in">
        <div>
          <h2>Ready to reserve your unit?</h2>
          <p>Browse every available listing, filter by budget and location, and send a viewing request to a verified agent.</p>
        </div>
        <button class="btn btn-orange btn-lg" @click="browseAll">Browse all listings →</button>
      </div>
    </section>
  </div>
</template>
