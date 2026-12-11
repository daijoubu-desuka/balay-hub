<script setup lang="ts">
definePageMeta({ middleware: 'auth' })
useHead({ title: 'My account | BahayHub Butuan' })

const auth = useAuthStore()
const store = usePropertyStore()
const ui = useUiStore()
const face = useFace()
const router = useRouter()
await store.load()
if (auth.accessToken && auth.user?.role === 'client') {
  try {
    await store.loadAppointments(auth.accessToken)
  } catch (error) {
    store.error = error instanceof Error ? error.message : 'Viewing requests could not be loaded.'
  }
}
const offerStore = useOfferStore()
const myOffers = computed(() => offerStore.forClient(auth.user?.id ?? ''))
async function respondToCounter(id: string, status: 'Accepted' | 'Declined') {
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  try {
    await offerStore.respond(id, status, auth.accessToken)
    ui.toast(status === 'Accepted' ? 'You accepted the counteroffer.' : 'You withdrew the offer.', status === 'Accepted' ? 'success' : 'info')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The offer could not be updated.', 'error')
  }
}
const notes: Record<string, string> = {
  client: 'Save homes, request viewings, and track offers from here.',
  agent: 'Manage your listings, appointments, and client offers from your workspace.',
  admin: 'Manage agents, listings, appointments, offers, and verification from your workspace.'
}

watch(() => auth.user, u => {
  if (u?.role === 'agent') router.replace('/agent')
  else if (u?.role === 'admin') router.replace('/admin')
}, { immediate: true })

const fmt = (s: string) => new Date(s).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
function out() { ui.logoutConfirm = true }
</script>

<template>
  <div v-if="auth.user" class="wrap account-page">
    <section class="acct-hero">
      <p class="ph-eyebrow">My account · Butuan City</p>
      <h1>Hello, {{ auth.user.name.split(' ')[0] }}.</h1>
      <p>Your saved homes, viewing requests and identity check, all in one place.</p>
    </section>
    <div class="acct-grid">
      <aside class="panel profile">
        <span class="avatar" aria-hidden="true"><img v-if="face(auth.user.id)" :src="face(auth.user.id)" alt="" class="x-ava-img" /><template v-else>{{ auth.initials }}</template></span>
        <h3>{{ auth.user.name }}</h3>
        <span class="role-tag">{{ auth.user.role }} account</span>
        <p style="color:var(--muted)">{{ auth.user.email }}</p>
        <p style="color:var(--muted);font-size:13px">{{ notes[auth.user.role] }}</p>
        <button class="btn btn-ghost" style="width:100%" @click="out"><Icon name="logout" /> Log out</button>
      </aside>
      <div style="display:grid;gap:20px;min-width:0">
        <SituationNotice />
        <ProfileEditor />
        <BuyerIdStatus />
        <section class="panel">
          <h2 style="font-size:20px;margin-bottom:8px">Property owner listings</h2>
          <p class="x-muted">Owner-submitted listings are not supported by the current API. Listings can currently be created by agent or admin accounts.</p>
        </section>
        <section class="panel">
          <h2 style="font-size:20px;margin-bottom:8px">Sales and payments</h2>
          <p class="x-muted">Sales, payment processing, and deal records are not available in the connected API yet.</p>
        </section>
        <section class="panel">
          <h2 style="font-size:20px;margin-bottom:14px">My offers</h2>
          <div v-if="myOffers.length" style="display:grid;gap:10px">
            <div v-for="offer in myOffers" :key="offer.id" class="inq">
              <div>
                <b>{{ offer.property }}</b>
                <p style="color:var(--muted);font-size:13px">{{ offer.listing === 'rent' ? 'Rental offer' : offer.listing === 'sale' ? 'Purchase offer' : 'Property offer' }} · Agent {{ offer.agent }}</p>
                <p style="margin-top:4px">
                  Your offer: <b>{{ peso(offer.offeredAmount) }}{{ offer.listing === 'rent' ? '/ month' : '' }}</b>
                </p>
                <p v-if="offer.counterAmount" style="color:var(--muted);font-size:13px">
                  Agent counteroffer: <b>{{ peso(offer.counterAmount) }}{{ offer.listing === 'rent' ? '/ month' : '' }}</b>
                </p>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
                <span class="x-pill" :class="offer.status.toLowerCase()">{{ offer.status }}</span>
                <div v-if="offer.status === 'Countered'" style="display:flex;gap:6px">
                  <button class="btn btn-navy btn-sm" @click="respondToCounter(offer.id, 'Accepted')">Accept counter</button>
                  <button class="btn btn-ghost btn-sm" @click="respondToCounter(offer.id, 'Declined')">Withdraw offer</button>
                </div>
              </div>
            </div>
          </div>
          <p v-if="offerStore.error" class="alert error" role="alert">{{ offerStore.error }}</p>
          <p v-else-if="!myOffers.length" style="color:var(--muted)">You have not sent any offers yet. Open an available property and choose “Make an offer”.</p>
        </section>
        <section id="saved" class="panel" style="scroll-margin-top:90px">
          <h2 style="font-size:20px;margin-bottom:14px">Saved homes ({{ store.savedItems.length }})</h2>
          <div v-if="store.savedItems.length" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">
            <PropertyCard v-for="p in store.savedItems" :key="p.id" :item="p" />
          </div>
          <div v-else class="empty" style="box-shadow:none;background:var(--bg)">
            <Icon name="heart" /><p>You have no saved homes yet.</p>
            <NuxtLink to="/browse" class="btn btn-navy">Browse properties</NuxtLink>
          </div>
        </section>
        <section id="inquiries" class="panel" style="scroll-margin-top:90px">
          <h2 style="font-size:20px;margin-bottom:14px">Viewing requests ({{ store.appointments.length }})</h2>
          <div v-if="store.appointments.length">
            <div v-for="i in store.appointments" :key="i.id" class="inq">
              <div>
                <b>{{ i.title }}</b>
                <p style="color:var(--muted);font-size:13px">{{ fmt(i.scheduledAt) }} · {{ i.status }}</p>
                <p v-if="i.notes" style="margin-top:4px;white-space:pre-line">{{ i.notes }}</p>
              </div>
            </div>
          </div>
          <p v-else style="color:var(--muted)">No viewing requests yet. Open a property and tap “Request a viewing”.</p>
        </section>
      </div>
    </div>
  </div>
</template>
