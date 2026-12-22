<script setup lang="ts">
import { unsplashSrcset } from '~/utils/unsplash'

definePageMeta({ key: r => r.fullPath })
const route = useRoute()
const router = useRouter()
const store = usePropertyStore()
const auth = useAuthStore()
const ui = useUiStore()
const idChecks = useIdCheckStore()
const reservationStore = useReservationStore()
const agentDirectory = useAgentDirectoryStore()
await store.load()

const p = computed(() => store.byId(String(route.params.id)))
const agentPhoto = computed(() => agentDirectory.items.find(agent => String(agent.id) === p.value?.agent.id)?.photoUrl || '')
const agentPhotoFailed = ref(false)
const active = ref(0)
const bad = reactive<Record<number, boolean>>({})
const mainImg = ref<HTMLImageElement | null>(null)
const activeImage = computed(() => p.value?.images[active.value])
const activeSrcset = computed(() => unsplashSrcset(activeImage.value, [480, 720, 1000]))
const thumbnailSrcset = (src: string) => unsplashSrcset(src, [160, 240, 320])
onMounted(() => {
  if (mainImg.value && mainImg.value.complete && mainImg.value.naturalWidth === 0) bad[active.value] = true
  void agentDirectory.load()
})
useHead({ title: computed(() => (p.value ? `${p.value.title} | BahayHub Butuan` : 'Property not found | BahayHub')) })
watch(() => route.params.id, () => { active.value = 0 })

const messageAgent = useMessageAgent()
const creds = useCredentialStore()
const agentVerified = computed(() => !!p.value && (p.value.agent.prcVerified || creds.isVerifiedName(p.value.agent.name)))
const saved = computed(() => !!p.value && store.saved.includes(p.value.id))
const showOfferForm = ref(false)
const requestingReservation = ref(false)
const reservationError = ref('')
const hasPendingReservation = computed(() => !!p.value && reservationStore.hasPendingForProperty(p.value.id))
onMounted(() => {
  if (auth.user?.role === 'client' && auth.accessToken) void reservationStore.load(auth.accessToken)
})
function messageListingAgent() {
  const property = p.value
  if (!property) return
  void messageAgent(
    { id: property.id, title: property.title },
    { id: property.agent.id, name: property.agent.name, role: 'agent' }
  )
}
async function requestReservation() {
  if (!auth.user || auth.user.role !== 'client') {
    ui.toast('Sign in to a client account to request a reservation.', 'error')
    router.push({ path: '/login', query: { role: 'client', redirect: route.fullPath } })
    return
  }
  if (!p.value || requestingReservation.value) return
  if (hasPendingReservation.value) {
    reservationError.value = 'You already have an open request for this listing.'
    return
  }
  requestingReservation.value = true
  reservationError.value = ''
  try {
    await reservationStore.request(p.value.id, auth.accessToken)
    ui.toast('Your reservation request was sent. It is not confirmed until the listing agent or an admin responds.', 'success')
  } catch (error) {
    reservationError.value = error instanceof Error ? error.message : 'The reservation request could not be sent.'
  } finally {
    requestingReservation.value = false
  }
}
function startOffer() {
  if (!auth.user || auth.user.role !== 'client') {
    ui.toast('Sign in to a client account to make an offer.')
    router.push({ path: '/login', query: { role: 'client', redirect: route.fullPath } })
    return
  }
  if (!idChecks.isVerified(auth.user.id)) {
    ui.toast('Submit a valid ID and wait for admin verification before making an offer.', 'error')
    router.push('/account#idcheck')
    return
  }
  showOfferForm.value = true
}
async function toggleSave() {
  if (!p.value) return
  if (!auth.isLoggedIn) {
    ui.toast('Please log in to save homes.')
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  try {
    const savedNow = await store.toggleSaved(p.value.id, p.value)
    ui.toast(savedNow ? 'Saved to your homes.' : 'Removed from saved homes.', savedNow ? 'success' : 'info')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'This home could not be saved.', 'error')
  }
}
async function share() {
  try { await navigator.clipboard.writeText(location.href); ui.toast('Link copied.', 'success') } catch { ui.toast('Copy the link from your address bar.') }
}
</script>

<template>
  <div class="wrap" style="padding-top:20px;padding-bottom:30px">
    <div v-if="!store.loaded && !store.error" class="empty" style="margin:40px 0">
      <Icon name="home" /><h2>Loading property details…</h2>
      <p style="color:var(--muted)">Please wait while we load this listing.</p>
    </div>
    <div v-else-if="store.error" class="empty" style="margin:40px 0">
      <Icon name="empty" /><h2>We couldn’t load this property</h2>
      <p style="color:var(--muted)">{{ store.error }}</p>
      <button type="button" class="btn btn-navy" @click="store.retry()">Try again</button>
    </div>
    <div v-else-if="!p" class="empty" style="margin:40px 0">
      <Icon name="empty" /><h2>We couldn’t find that property</h2>
      <p style="color:var(--muted)">It may have been removed or the link is incorrect.</p>
      <NuxtLink to="/browse" class="btn btn-navy">Back to listings</NuxtLink>
    </div>
    <template v-else>
      <nav class="crumbs" aria-label="Breadcrumb"><NuxtLink to="/browse">Browse properties</NuxtLink><span>/</span><span>{{ p.title }}</span></nav>
      <div class="detail">
        <div style="min-width:0">
          <div class="gallery">
            <div class="main">
              <Transition name="fade" mode="out-in">
                <img v-if="!bad[active] && activeImage" ref="mainImg" :key="active" :src="activeImage" :srcset="activeSrcset" sizes="(max-width: 980px) 100vw, 60vw" width="1000" height="625" fetchpriority="high" :alt="`${p.title} photo ${active + 1}`" @error="bad[active] = true" />
                <div v-else :key="'b' + active" class="img-fallback"><Icon name="home" /></div>
              </Transition>
              <div class="badges"><span class="tagb" :class="p.listing">{{ p.listing === 'sale' ? 'For Sale' : 'For Rent' }}</span><span class="tagb" :class="p.status === 'available' ? 'ok' : 'warn'"><i />{{ p.status }}</span></div>
            </div>
            <div class="thumbs">
              <button v-for="(img, i) in p.images" :key="img" :aria-current="active === i" :aria-label="`Show photo ${i + 1}`" @click="active = i"><img :src="img" :srcset="thumbnailSrcset(img)" sizes="160px" alt="" loading="lazy" /></button>
            </div>
          </div>

          <div class="panel" style="margin-top:20px">
            <p class="eyebrow">{{ typeLabel[p.type] }}</p>
            <h1>{{ p.title }}</h1>
            <p class="loc"><Icon name="pin" />{{ p.location }}, Butuan City, Agusan del Norte</p>
            <p class="big-price">{{ peso(p.price) }}<small v-if="p.listing === 'rent'" style="font-size:15px;font-weight:500;color:var(--muted)"> / month</small></p>
            <div class="facts">
              <div v-if="p.type !== 'commercial'" class="fact"><small>Bedrooms</small><b>{{ p.beds === 0 ? 'Studio' : p.beds }}</b></div>
              <div class="fact"><small>Bathrooms</small><b>{{ p.baths }}</b></div>
              <div class="fact"><small>Floor area</small><b>{{ formatNumber(p.sqm) }} sqm</b></div>
              <div v-if="p.lot" class="fact"><small>Lot area</small><b>{{ formatNumber(p.lot) }} sqm</b></div>
              <div class="fact"><small>Stage</small><b style="font-size:14px">{{ (stageLabel[p.stage] || p.stage || '—').replace(/ \(.*\)/, '') }}</b></div>
              <div v-if="p.hoa" class="fact"><small>HOA dues</small><b>₱{{ p.hoa }} / sqm</b></div>
            </div>
            <h3 style="font-size:17px;margin-bottom:8px">About this property</h3>
            <p style="line-height:1.7">{{ p.description }}</p>
            <div class="feat"><span v-for="f in p.features" :key="f">{{ f }}</span></div>
            <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">
              <ClientOnly>
                <button class="btn" :class="saved ? 'btn-orange' : 'btn-ghost'" @click="toggleSave"><Icon name="heart" :style="saved ? 'fill:currentColor' : ''" /> {{ saved ? 'Saved' : 'Save home' }}</button>
                <template #fallback><button class="btn btn-ghost" type="button" disabled><Icon name="heart" /> Save home</button></template>
              </ClientOnly>
              <button class="btn btn-ghost" @click="share">Copy link</button>
            </div>
          </div>
          <FinancingCalculator v-if="p.listing === 'sale'" :property="p" style="margin-top:20px" />
        </div>

        <aside class="aside">
          <div class="panel">
            <div class="agent" style="margin-bottom:14px">
              <span class="avatar" style="width:44px;height:44px;font-size:14px" aria-hidden="true">
                <img v-if="agentPhoto && !agentPhotoFailed" :src="agentPhoto" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%" @error="agentPhotoFailed = true" />
                <template v-else>{{ p.agent.initials }}</template>
              </span>
              <div><NuxtLink :to="`/agents/${agentSlug(p.agent.name)}`" class="x-agent-link"><b style="font-size:15px">{{ p.agent.name }}</b></NuxtLink><small v-if="!agentVerified">Contact unverified</small><VerifiedBadge v-else /></div>
            </div>
            <ClientOnly>
              <button v-if="auth.user?.role !== 'agent' && auth.user?.role !== 'admin'" class="btn btn-ghost" style="width:100%;justify-content:center;margin-bottom:14px" @click="messageListingAgent"><Icon name="mail" /> Message agent</button>
            </ClientOnly>
            <h2 style="font-size:19px;margin-bottom:14px">{{ p.cta === 'Join Waitlist' ? 'Join the waitlist' : 'Contact this property' }}</h2>
            <InquiryForm :property-id="p.id" :title="p.title" />
            <ClientOnly>
              <AppointmentBooking :property-id="p.id" />
            </ClientOnly>
            <ClientOnly>
              <button
                v-if="p.status === 'available' && auth.user?.role !== 'agent' && auth.user?.role !== 'admin'"
                class="btn btn-navy"
                style="width:100%;justify-content:center;margin-top:12px"
                @click="startOffer"
              >
                Make a {{ p.listing === 'rent' ? 'rental' : 'purchase' }} offer
              </button>
            </ClientOnly>
            <ClientOnly>
              <div v-if="p.status === 'available' && auth.user?.role !== 'agent' && auth.user?.role !== 'admin'" style="margin-top:10px">
                <p v-if="reservationError" class="err" role="alert" style="margin-bottom:8px">{{ reservationError }}</p>
                <p v-if="hasPendingReservation" class="x-muted" role="status" style="margin-bottom:8px">
                  You already have a pending reservation request for this listing.
                  <NuxtLink to="/account#reservations">View request</NuxtLink>
                </p>
                <button v-else type="button" class="btn btn-ghost" style="width:100%;justify-content:center" :disabled="requestingReservation" @click="requestReservation">
                  <span v-if="requestingReservation" class="spinner" />
                  <template v-else>Request reservation</template>
                </button>
                <p class="x-muted" style="font-size:12px;margin-top:6px">No payment is taken here. The request remains pending until the listing agent or an admin responds.</p>
              </div>
            </ClientOnly>
          </div>
          <div class="note-box"><Icon name="shield" /><div><b>Butuan City listings</b>Listing details only. Titles and contacts are not verified; agents with the PRC Verified badge had their license reviewed by an admin.</div></div>
        </aside>
      </div>
      <OfferForm v-if="showOfferForm && p.status === 'available'" :property="p" @close="showOfferForm = false" />
    </template>
  </div>
</template>
