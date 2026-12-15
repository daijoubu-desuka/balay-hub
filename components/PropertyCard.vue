<script setup lang="ts">
import type { Property } from '~/stores/properties'
import { unsplashSrcset } from '~/utils/unsplash'
import { calculateFinancing } from '~/utils/financing'

const p = defineProps<{ item: Property }>()
const store = usePropertyStore()
const financing = useFinancingStore()
const auth = useAuthStore()
const ui = useUiStore()
const agentDirectory = useAgentDirectoryStore()
const face = useFace()
const router = useRouter()
const route = useRoute()

const failed = ref(false)
const agentPhotoFailed = ref(false)
const imgEl = ref<HTMLImageElement | null>(null)
const imageSrcset = computed(() => unsplashSrcset(p.item.images[0], [480, 720, 1000]))
const agentPhoto = computed(() => {
  const agent = agentDirectory.items.find(item => String(item.id) === p.item.agent.id)
  return agent?.photoUrl || face(p.item.agent.id)
})
onMounted(() => {
  // the image may have failed before hydration attached the error handler
  if (imgEl.value && imgEl.value.complete && imgEl.value.naturalWidth === 0) failed.value = true
  void agentDirectory.load()
})
const pop = ref(false)
const isSaved = computed(() => store.saved.includes(p.item.id))
const affordability = computed(() => p.item.listing === 'sale' && financing.valid
  ? calculateFinancing(financing.inputs, p.item.price).affordable
  : null)

const creds = useCredentialStore()
const iconFor = (f: string) => {
  const s = f.toLowerCase()
  if (s.includes('pool')) return 'pool'
  if (s.includes('slot') || s.includes('park') || s.includes('carport') || s.includes('garage')) return 'car'
  if (s.includes('smart') || s.includes('wi-fi')) return 'wifi'
  if (s.includes('zone')) return 'zone'
  if (s.includes('balcony')) return 'balcony'
  return 'check'
}

async function toggle() {
  if (!auth.isLoggedIn) {
    ui.toast('Please log in to save homes.', 'info')
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  try {
    const saved = await store.toggleSaved(p.item.id, p.item)
    pop.value = true
    setTimeout(() => (pop.value = false), 400)
    ui.toast(saved ? 'Saved to your homes.' : 'Removed from saved homes.', saved ? 'success' : 'info')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'This home could not be saved.', 'error')
  }
}
</script>

<template>
  <article class="card">
    <div class="card-media">
      <NuxtLink :to="`/property/${item.id}`" :aria-label="`View ${item.title}`" style="display:block;width:100%;height:100%">
        <img v-if="!failed && item.images[0]" ref="imgEl" :src="item.images[0]" :srcset="imageSrcset" sizes="(max-width: 680px) 100vw, (max-width: 980px) 50vw, 33vw" width="1000" height="563" decoding="async" :alt="`${item.title} in ${item.location}, Butuan City`" loading="lazy" @error="failed = true" />
        <div v-else class="img-fallback"><Icon name="home" /></div>
      </NuxtLink>
      <div class="badges">
        <span class="tagb" :class="item.listing">{{ item.listing === 'sale' ? 'For Sale' : 'For Rent' }}</span>
        <span class="tagb" :class="item.status === 'available' ? 'ok' : 'warn'"><i />{{ item.status }}</span>
      </div>
      <button class="heart" :class="{ pop }" :aria-pressed="isSaved" :aria-label="(isSaved ? 'Remove ' : 'Save ') + item.title" @click="toggle">
        <Icon name="heart" :style="isSaved ? 'fill:currentColor' : ''" />
      </button>
      <span class="media-label" :class="{ orange: item.listing === 'rent' }">{{ item.badge }}</span>
    </div>
    <div class="card-body">
      <div>
        <div class="price-row">
          <span class="price">{{ peso(item.price) }}<small v-if="item.listing === 'rent'"> / mo</small></span>
          <span class="price-note">{{ item.tag }}</span>
        </div>
        <p v-if="affordability !== null" class="finance-card-status" :class="affordability ? 'is-affordable' : 'is-over-budget'">
          {{ affordability ? 'Within your estimate' : 'Above your estimate' }}
        </p>
        <NuxtLink :to="`/property/${item.id}`"><h3 class="card-title" style="margin-top:8px">{{ item.title }}</h3></NuxtLink>
        <p class="loc"><Icon name="pin" />{{ item.location }}, Butuan City</p>
      </div>
      <div class="specs">
        <span v-if="item.type !== 'commercial'" class="spec"><Icon name="bed" />{{ item.beds === 0 ? 'Studio' : item.beds + (item.beds === 1 ? ' Bed' : ' Beds') }}</span>
        <span class="spec"><Icon name="bath" />{{ item.baths }} {{ item.baths === 1 ? 'Bath' : 'Baths' }}</span>
        <span class="spec"><Icon name="area" />{{ formatNumber(item.sqm) }} sqm</span>
        <span v-if="item.features[0]" class="spec"><Icon :name="iconFor(item.features[0])" />{{ item.features[0] }}</span>
      </div>
      <div class="card-foot">
        <div class="agent">
          <span class="avatar" aria-hidden="true">
            <img v-if="agentPhoto && !agentPhotoFailed" :src="agentPhoto" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%" @error="agentPhotoFailed = true" />
            <template v-else>{{ item.agent.initials }}</template>
          </span>
          <div><NuxtLink :to="`/agents/${agentSlug(item.agent.name)}`" class="x-agent-link"><b>{{ item.agent.name }}</b></NuxtLink><VerifiedBadge v-if="creds.isVerifiedName(item.agent.name)" /><small v-else>Contact unverified</small></div>
        </div>
        <NuxtLink :to="`/property/${item.id}`" class="btn btn-sm" :class="item.cta ? 'btn-soft' : 'btn-navy'">{{ item.cta || 'View Details' }}</NuxtLink>
      </div>
    </div>
  </article>
</template>
