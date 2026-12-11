<script setup lang="ts">
import type { Role } from '~/stores/auth'
import type { ClientOffer } from '~/stores/offers'
import type { Appointment } from '~/stores/properties'

definePageMeta({ middleware: 'auth', ssr: false })
useHead({ title: 'Agent Workspace | BahayHub Butuan' })

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()
const creds = useCredentialStore()
const msgStore = useMessageStore()
const offerStore = useOfferStore()
const propertyStore = usePropertyStore()
await propertyStore.load()
const appointmentError = ref('')
const listingError = ref('')
if (auth.accessToken) {
  try {
    await propertyStore.loadAppointments(auth.accessToken)
  } catch (error) {
    appointmentError.value = error instanceof Error ? error.message : 'Appointments could not be loaded.'
  }
  await propertyStore.loadMine(auth.accessToken)
  listingError.value = propertyStore.listingsError
  try {
    await propertyStore.loadPropertyTypes(auth.accessToken)
  } catch (error) {
    listingError.value = error instanceof Error ? error.message : 'Property types could not be loaded.'
  }
}

// Guard agent workspace
watch(() => auth.user, u => {
  if (u && u.role !== 'agent') router.replace('/account')
  if (!u) router.replace('/login?role=agent')
}, { immediate: true })

const baseTabs = [
  { id: 'overview',     label: 'Overview' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'verification', label: 'Verification' },
  { id: 'messages',     label: 'Messages' },
  { id: 'listings',     label: 'Listings' },
  { id: 'offers',       label: 'Offers' },
  { id: 'profile',      label: 'Profile' },
]
const unreadMsgs = computed(() => msgStore.unread(auth.user))
const tabs = computed(() => baseTabs.map(t => t.id === 'messages' ? { ...t, badge: unreadMsgs.value } : t))
const activeTab = ref(baseTabs.some(t => t.id === route.query.tab) ? String(route.query.tab) : 'overview')
// notification links (/agent?tab=...) switch tabs even when this page is already open
watch(() => route.query.tab, t => {
  if (!baseTabs.some(x => x.id === t) || activeTab.value === t) return
  activeTab.value = String(t)
  if (!route.query.focus) window.scrollTo({ top: 0, behavior: 'smooth' }) // a focused row scrolls itself into view
})
// clicking a tab writes it to the URL, so a notification that links to any tab is always a real navigation
watch(activeTab, t => {
  ui.workspaceActiveTab = t
  if (route.query.tab !== t) router.replace({ query: { tab: t } })
}, { immediate: true })
watch(tabs, value => { ui.workspaceTabs = value }, { immediate: true })

const HERO: Record<string, [string, string]> = {
  verification: ['Get PRC verified', 'Submit your PRC license so an admin can verify you and unlock listings.'],
  profile: ['Your profile', 'Your photo and details as clients and admins see them.'],
  messages: ['Messages', 'Talk with clients and admins through BahayHub conversations.']
}
const heroTitle = computed(() => HERO[activeTab.value]?.[0] ?? `${greeting}, ${firstName.value}.`)
const heroSub = computed(() => HERO[activeTab.value]?.[1] ?? 'Manage property listings, viewing schedules, and client offers in one place.')
const verified = computed(() => !!auth.user && creds.isVerified(auth.user.id))
// ---- Overview summary
const myCred = computed(() => (auth.user ? creds.of(auth.user.id) : undefined))
const attention = computed(() => [
  { label: 'Unread messages', count: unreadMsgs.value, to: '/agent?tab=messages', icon: 'chat', urgent: true },
  { label: 'Viewings to confirm', count: appointments.value.filter(a => a.status === 'Pending').length, to: '/agent?tab=appointments', icon: 'calendar' },
  { label: 'Offers to answer', count: clientOffers.value.filter(o => o.status === 'Pending').length, to: '/agent?tab=offers', icon: 'cash' },
  { label: verified.value ? 'License verified' : 'License not verified yet', count: verified.value ? 0 : 1, to: '/agent?tab=verification', icon: 'shield', urgent: true }
])

const lockMsg = 'Get PRC verified first. Open the Verification tab to submit your license.'

const hour = new Date().getHours()
const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
const firstName = computed(() => auth.user?.name.split(' ')[0] ?? 'Agent')

// --- Reactive State for Agent Features ---

// Appointments
const appointmentMonths = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const appointmentDateParts = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return { day: date.getDate(), month: appointmentMonths[date.getMonth()] ?? '' }
}
const appointmentDateLabel = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(year, month - 1, day))
}
const todayDate = (() => {
  const parts = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date())
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
})()

const appointmentView = (appointment: Appointment) => {
  const date = new Date(appointment.scheduledAt)
  const parts = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date)
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? ''
  return {
    ...appointment,
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(date),
    client: appointment.clientName,
    phone: appointment.clientPhone,
    property: appointment.title,
    type: 'Property viewing'
  }
}
const appointments = computed(() => propertyStore.appointments.map(appointmentView))

const upcomingAppointments = computed(() => appointments.value
  .filter(a => a.date >= todayDate && a.status !== 'Completed' && a.status !== 'Cancelled')
  .sort((a, b) => a.date.localeCompare(b.date)))

async function updateApptStatus(item: Appointment, newStatus: 'confirmed' | 'completed') {
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  try {
    await propertyStore.updateAppointment(item.id, newStatus, auth.accessToken)
    ui.toast(`Appointment marked as ${newStatus}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The appointment could not be updated.', 'error')
  }
}

// 4. Listings Management
interface AgentListing {
  id: string
  title: string
  location: string
  price: string
  type: string
  beds: number
  baths: number
  sqm: number
  status: 'Active' | 'Under Offer' | 'Draft' | 'In Review' | 'Closed'
  badge: string
  moderationStatus: string
}

const myListings = computed<AgentListing[]>(() => propertyStore.myListings.map(property => ({
  id: property.id,
  title: property.title,
  location: property.location,
  price: `₱${property.price.toLocaleString('en-PH')}${property.listing === 'rent' ? ' / mo' : ''}`,
  type: property.type,
  beds: property.beds,
  baths: property.baths,
  sqm: property.sqm,
  status: property.moderationStatus === 'published'
    ? property.status === 'available' ? 'Active' : property.status === 'reserved' ? 'Under Offer' : 'Closed'
    : property.moderationStatus === 'awaiting_review' ? 'In Review' : 'Draft',
  badge: property.badge || property.moderationStatus || 'Listing',
  moderationStatus: property.moderationStatus || 'draft'
})))

const showAddListingModal = ref(false)
const newListing = reactive({
  title: '',
  location: '',
  street: '',
  description: '',
  listingType: 'sale' as 'sale' | 'rent',
  price: '',
  typeId: 0,
  beds: 0,
  baths: 0,
  sqm: ''
})

async function addListingDraft() {
  if (!verified.value) { ui.toast(lockMsg, 'error'); return }
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  if (newListing.title.trim().length < 5 || !newListing.description.trim() || !newListing.street.trim() ||
      !newListing.location.trim() || !(Number(newListing.price) > 0) || !newListing.typeId) {
    ui.toast('Enter a title, description, address, property type, and valid price.', 'error')
    return
  }
  try {
    await propertyStore.createListing({
      title: newListing.title.trim(),
      description: newListing.description.trim(),
      price: Number(newListing.price),
      listingType: newListing.listingType,
      typeId: newListing.typeId,
      bedrooms: Number(newListing.beds) || 0,
      bathrooms: Number(newListing.baths) || 0,
      ...(Number(newListing.sqm) > 0 ? { floorAreaSqm: Number(newListing.sqm) } : {}),
      address: { street: newListing.street.trim(), barangay: newListing.location.trim(), locality: 'Butuan City', city: 'Butuan City' },
      saveAsDraft: true
    }, auth.accessToken)
    ui.toast(`Listing draft "${newListing.title.trim()}" saved.`, 'success')
    showAddListingModal.value = false
    Object.assign(newListing, { title: '', location: '', street: '', description: '', listingType: 'sale', price: '', typeId: 0, beds: 0, baths: 0, sqm: '' })
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The listing could not be saved.', 'error')
  }
}

async function submitListingForReview(item: AgentListing) {
  if (!verified.value) { ui.toast(lockMsg, 'error'); return }
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  try {
    await propertyStore.submitListing(item.id, auth.accessToken)
    listingError.value = ''
    ui.toast('Listing submitted for admin review.', 'success')
  } catch (error) {
    listingError.value = error instanceof Error ? error.message : 'The listing could not be submitted.'
    ui.toast(listingError.value, 'error')
  }
}

// 5. Offers
const clientOffers = computed(() => offerStore.forAgent(auth.user?.name ?? ''))
const counterDraft = reactive<Record<string, string>>({})

async function replyToClientOffer(id: string, status: 'Accepted' | 'Declined') {
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  try {
    await offerStore.respond(id, status, auth.accessToken)
    ui.toast(`Offer ${id} ${status.toLowerCase()}.`, status === 'Accepted' ? 'success' : 'info')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The offer could not be updated.', 'error')
  }
}
async function counterClientOffer(offer: ClientOffer) {
  const amount = Number(counterDraft[offer.id])
  if (!(amount > 0)) { ui.toast('Enter a counteroffer greater than zero.', 'error'); return }
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  try {
    await offerStore.counter(offer.id, amount, auth.accessToken)
    ui.toast(`Counteroffer sent to ${offer.buyer}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The counteroffer could not be sent.', 'error')
  }
}

</script>

<template>
  <div v-if="auth.user && auth.user.role === 'agent'" class="ws-page ws-app-layout ws-agent-layout">
    <WorkspaceSidebar role="agent" :tabs="tabs" :active-tab="activeTab" @select="activeTab = $event" />
    <div class="ws-main">

    <!-- Hero Banner -->
    <div class="ws-hero">
      <div class="ws-hero-brandmark" aria-hidden="true"><Logo :size="26" /></div>
      <div class="wrap ws-hero-in">
        <div class="ws-hero-left">
          <p class="ws-eyebrow">Agent Workspace <span class="ws-dot">·</span> Butuan City</p>
          <Transition name="swap" mode="out-in">
            <div :key="heroTitle">
              <h1 class="ws-title">{{ heroTitle }}</h1>
              <p class="ws-sub">{{ heroSub }}</p>
            </div>
          </Transition>
          <div class="ws-notice">
            <span class="ws-notice-dot" />
            <span><b>Backend connected:</b> Listings, appointments, offers, and messages use your BahayHub account.</span>
          </div>
        </div>
        <div class="ws-hero-card">
          <div class="ws-hero-identity">
            <p class="ws-signed-label">Authorized Real Estate Agent</p>
            <p class="ws-signed-email">{{ auth.user.email }}</p>
            <p class="ws-signed-note">{{ verified ? 'PRC verified' : 'Verification pending' }}</p>
          </div>
          <div class="ws-hero-actions">
            <VerifiedBadge v-if="verified" />
          </div>
        </div>
      </div>
    </div>

    <!-- Tab Nav -->
    <div class="ws-tabs-bar">
      <div class="wrap">
        <nav class="ws-tabs" role="tablist">
          <button
            v-for="tab in tabs" :key="tab.id"
            role="tab" :aria-selected="activeTab === tab.id"
            :class="['ws-tab', { active: activeTab === tab.id }]"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
            <span v-if="tab.badge" class="ws-tab-badge">{{ tab.badge }}</span>
          </button>
        </nav>
      </div>
    </div>

    <!-- Main Workspace Content -->
    <div class="wrap ws-body">
      <SituationNotice />
      <Transition name="swap" mode="out-in">

      <!-- ================= TAB: OVERVIEW ================= -->

      <section v-if="activeTab === 'overview'" class="ws-panel-fade x-dashboard">
        <div class="ws-snapshot-header x-dashboard-heading">
          <div>
            <p class="ws-section-eyebrow">Workspace Snapshot</p>
            <h2 class="ws-section-title">Today's Activity</h2>
            <p class="ws-section-sub">Live listing, appointment, offer, and conversation records.</p>
          </div>
          <button class="btn btn-navy btn-sm" @click="activeTab = 'profile'">Manage Agent Profile →</button>
        </div>

        <AttentionStrip :items="attention" />

        <p class="x-ov-label">Live records</p>
        <div class="ws-stats">
          <NuxtLink to="/agent?tab=listings" class="ws-stat clickable"><div class="ws-stat-top"><span class="ws-stat-label">My listings</span><span class="ws-stat-icon"><Icon name="building" /></span></div><div class="ws-stat-val">{{ myListings.length }}</div><div class="ws-stat-sub">Listings returned by the API</div></NuxtLink>
          <NuxtLink to="/agent?tab=appointments" class="ws-stat clickable"><div class="ws-stat-top"><span class="ws-stat-label">Appointments</span><span class="ws-stat-icon"><Icon name="calendar" /></span></div><div class="ws-stat-val">{{ appointments.length }}</div><div class="ws-stat-sub">Records returned by the API</div></NuxtLink>
          <NuxtLink to="/agent?tab=offers" class="ws-stat clickable"><div class="ws-stat-top"><span class="ws-stat-label">Offers</span><span class="ws-stat-icon"><Icon name="cash" /></span></div><div class="ws-stat-val">{{ clientOffers.length }}</div><div class="ws-stat-sub">Records returned by the API</div></NuxtLink>
          <NuxtLink to="/agent?tab=messages" class="ws-stat clickable"><div class="ws-stat-top"><span class="ws-stat-label">Unread messages</span><span class="ws-stat-icon"><Icon name="chat" /></span></div><div class="ws-stat-val">{{ unreadMsgs }}</div><div class="ws-stat-sub">Unread conversation messages</div></NuxtLink>
        </div>

        <div class="x-ov-3">
          <div class="ws-card">
            <p class="ws-card-eyebrow">Not available in the connected API</p>
            <h3 class="ws-card-title">Payment records and commission tracking</h3>
            <p class="ws-card-sub">These features are hidden until the backend provides payment records and processing endpoints.</p>
          </div>
          <div class="ws-card">
            <p class="ws-card-eyebrow">Professional credentials</p>
            <h3 class="ws-card-title">PRC verification</h3>
            <div v-if="myCred" class="ws-coverage-stats" style="margin-top:8px">
              <div class="ws-coverage-row"><span>PRC license</span><b>{{ myCred.status }}</b></div>
              <div class="ws-coverage-row"><span>Expires</span><b>{{ fmtMonth(myCred.expiryDate) }}</b></div>
            </div>
            <p v-else class="x-muted">No verification record is available.</p>
          </div>
          <RecentFeed />
        </div>

        <p class="x-ov-label">Day-to-day</p>
        <div class="ws-stats">
          <div class="ws-stat clickable" @click="activeTab = 'appointments'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Upcoming viewings</span>
              <span class="ws-stat-icon"><Icon name="calendar" /></span>
            </div>
            <div class="ws-stat-val">{{ upcomingAppointments.length }}</div>
            <div class="ws-stat-sub">
              {{ upcomingAppointments.length
                ? `Next scheduled for ${appointmentDateLabel(upcomingAppointments[0].date)}, ${upcomingAppointments[0].time}`
                : 'No upcoming viewings scheduled' }}
            </div>
          </div>

          <div class="ws-stat clickable" @click="activeTab = 'messages'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Active conversations</span>
              <span class="ws-stat-icon"><Icon name="chat" /></span>
            </div>
            <div class="ws-stat-val">{{ msgStore.mine(auth.user).length }}</div>
            <div class="ws-stat-sub">{{ unreadMsgs }} unread</div>
          </div>

          <div class="ws-stat clickable" @click="activeTab = 'listings'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">My active listings</span>
              <span class="ws-stat-icon"><Icon name="home" /></span>
            </div>
            <div class="ws-stat-val">{{ myListings.filter(l => l.status === 'Active').length }}</div>
            <div class="ws-stat-sub">Listings returned by the API</div>
          </div>
        </div>

        <div class="ws-grid2">
          <!-- Upcoming appointments preview -->
          <div class="ws-card">
            <div class="ws-card-header">
              <div>
                <p class="ws-card-eyebrow">Next Up</p>
                <h3 class="ws-card-title">Scheduled Property Viewings</h3>
              </div>
              <button class="ws-link-btn" @click="activeTab = 'appointments'">Full calendar view →</button>
            </div>
            <div v-for="a in upcomingAppointments.slice(0, 3)" :key="a.id" class="ws-appt">
              <div class="ws-appt-date">
                <span class="ws-appt-day">{{ appointmentDateParts(a.date).day }}</span>
                <span class="ws-appt-month">{{ appointmentDateParts(a.date).month }}</span>
              </div>
              <div class="ws-appt-info">
                <b>{{ a.client }}</b>
                <p>{{ a.property }} · {{ a.time }}</p>
                <small style="color:var(--muted)">{{ a.type }} · {{ a.location }}</small>
              </div>
              <span :class="['ws-badge', a.status === 'Confirmed' ? 'ws-badge-green' : 'ws-badge-orange']">{{ a.status }}</span>
            </div>
          </div>

          <!-- Quick Actions & Pipeline -->
          <div class="ws-card">
            <p class="ws-card-eyebrow">Quick Actions</p>
            <h3 class="ws-card-title">Direct Agent Tools</h3>
            <p class="ws-card-sub">Manage draft properties, appointments, conversations, and client offers.</p>
            <div class="ws-actions">
              <button class="ws-action-btn" :disabled="!verified" :title="verified ? '' : lockMsg" @click="showAddListingModal = true; activeTab = 'listings'">
                <Icon name="plus" /> Post New Listing Draft
              </button>
              <button class="ws-action-btn" @click="activeTab = 'messages'">
                <Icon name="chat" /> Open messages
              </button>
              <button class="ws-action-btn" @click="activeTab = 'offers'">
                <Icon name="cash" /> Review Purchase Offers ({{ clientOffers.length }})
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: APPOINTMENTS ================= -->
      <section v-else-if="activeTab === 'appointments'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Schedule</p>
            <h2 class="ws-section-title">Property Viewings &amp; Meetings</h2>
            <p class="ws-section-sub">Confirmed and requested buyer walkthroughs across your active Butuan listings.</p>
          </div>
          <p class="x-muted">Clients request viewings from property pages; appointments appear here when submitted.</p>
        </div>
        <p v-if="appointmentError" class="alert error" role="alert">{{ appointmentError }}</p>

        <div class="ws-cards-stack">
          <p v-if="!appointments.length && !appointmentError" class="x-empty">No appointments have been requested for your listings.</p>
          <div v-for="a in appointments" :key="a.id" class="ws-card ws-appt-card">
            <div class="ws-appt-card-left">
              <div class="ws-appt-calendar-badge">
                <span class="day">{{ appointmentDateParts(a.date).day }}</span>
                <span class="month">{{ appointmentDateParts(a.date).month }}</span>
              </div>
              <div class="ws-appt-meta">
                <div style="display:flex;align-items:center;gap:8px">
                  <h3 style="font-size:16px;color:var(--ink);font-weight:700">{{ a.client }}</h3>
                  <span :class="['ws-badge', a.status === 'Confirmed' ? 'ws-badge-green' : a.status === 'Pending' ? 'ws-badge-orange' : 'ws-badge-outline']">{{ a.status }}</span>
                </div>
                <p style="font-size:14px;color:var(--navy);font-weight:600;margin-top:2px">{{ a.property }}</p>
                <p style="font-size:12.5px;color:var(--muted)">{{ a.location }} · {{ a.time }} · {{ a.type }}</p>
                <p v-if="a.phone" style="font-size:12.5px;color:var(--muted)"><Icon name="phone" /> {{ a.phone }}</p>
              </div>
            </div>
            <div class="ws-appt-card-right">
              <button v-if="a.status === 'Pending'" class="btn btn-navy btn-sm" @click="updateApptStatus(a, 'confirmed')">Confirm</button>
              <button v-if="a.status === 'Confirmed'" class="btn btn-ghost btn-sm" @click="updateApptStatus(a, 'completed')">Mark done</button>
            </div>
          </div>
        </div>
      </section>

      <VerificationAgent v-else-if="activeTab === 'verification'" />

      <!-- ================= TAB: MESSAGES ================= -->
      <MessagesPanel v-else-if="activeTab === 'messages'" />

      <!-- ================= TAB: LISTINGS ================= -->
      <section v-else-if="activeTab === 'listings'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Portfolio</p>
            <h2 class="ws-section-title">My Managed Properties ({{ myListings.length }})</h2>
            <p class="ws-section-sub">Published and draft listings under your licensed agent profile in Butuan City.</p>
          </div>
          <button class="btn btn-orange btn-sm" :disabled="!verified || !propertyStore.propertyTypes.length" :aria-describedby="verified ? undefined : 'lock-note'" @click="showAddListingModal = true">+ Create listing draft</button>
        </div>

        <p v-if="!verified" id="lock-note" class="x-lock" role="note">{{ lockMsg }} <button class="ws-link-btn" @click="activeTab = 'verification'">Go to Verification →</button></p>
        <p v-if="listingError" class="alert error" role="alert">{{ listingError }}</p>
        <p v-if="!myListings.length && !listingError" class="x-empty">You have no property listings yet.</p>
        <!-- Add Listing Modal / Box -->
        <div v-if="showAddListingModal" class="ws-card ws-form-card" style="margin-bottom:20px">
          <div class="ws-card-header">
            <h3>Create Property Listing Draft</h3>
            <button class="btn btn-ghost btn-sm" @click="showAddListingModal = false">Cancel</button>
          </div>
          <form class="ws-form-grid" @submit.prevent="addListingDraft">
            <div class="form-row">
              <label>Property title</label>
              <input v-model="newListing.title" class="input" minlength="5" maxlength="150" required />
            </div>
            <div class="form-row">
              <label>Street / address</label>
              <input v-model="newListing.street" class="input" maxlength="150" required />
            </div>
            <div class="form-row">
              <label>Barangay / location</label>
              <input v-model="newListing.location" class="input" maxlength="100" required />
            </div>
            <div class="form-row">
              <label>Property type</label>
              <select v-model.number="newListing.typeId" class="input" required>
                <option :value="0" disabled>Select a type</option>
                <option v-for="type in propertyStore.propertyTypes" :key="type.id" :value="type.id">{{ type.name }}</option>
              </select>
            </div>
            <div class="form-row">
              <label>Listing type</label>
              <select v-model="newListing.listingType" class="input"><option value="sale">For sale</option><option value="rent">For rent</option></select>
            </div>
            <div class="form-row">
              <label>Price (PHP)</label>
              <input v-model="newListing.price" class="input" type="number" min="1" step="1" required />
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label>Description</label>
              <textarea v-model="newListing.description" class="input" rows="4" maxlength="5000" required />
            </div>
            <div class="form-row">
              <label>Bedrooms / Baths / Floor Area</label>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
                <input v-model="newListing.beds" type="number" class="input" placeholder="Beds" />
                <input v-model="newListing.baths" type="number" class="input" placeholder="Baths" />
                <input v-model="newListing.sqm" type="number" class="input" placeholder="Floor area (sqm)" />
              </div>
            </div>
            <div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px;margin-top:10px">
              <button type="button" class="btn btn-ghost btn-sm" @click="showAddListingModal = false">Cancel</button>
              <button type="submit" class="btn btn-navy btn-sm">Save Listing Draft</button>
            </div>
          </form>
        </div>

        <div class="ws-grid2">
          <div v-for="l in myListings" :key="l.id" class="ws-card ws-listing-item-card">
            <div class="ws-listing-top">
              <div>
                <span class="media-label" style="position:static;display:inline-block;margin-bottom:6px">{{ l.badge }}</span>
                <span :class="['ws-badge', l.status === 'Active' ? 'ws-badge-green' : l.status === 'Under Offer' ? 'ws-badge-orange' : l.status === 'In Review' ? 'ws-badge-blue' : 'ws-badge-outline']" style="margin-left:6px">
                  {{ l.status }}
                </span>
                <h3 style="font-size:16px;color:var(--ink);font-weight:700;margin-top:4px">{{ l.title }}</h3>
                <p style="font-size:12.5px;color:var(--muted)"><Icon name="pin" /> {{ l.location }} · {{ l.type }}</p>
              </div>
              <div class="ws-listing-price-tag">
                {{ l.price }}
              </div>
            </div>

            <div class="ws-listing-specs">
              <span><Icon name="bed" /> {{ l.beds }} Beds</span>
              <span><Icon name="bath" /> {{ l.baths }} Baths</span>
              <span><Icon name="area" /> {{ l.sqm }} sqm</span>
            </div>

            <div class="ws-listing-actions">
              <button v-if="['draft', 'needs_revision'].includes(l.moderationStatus)" class="btn btn-ghost btn-sm" @click="submitListingForReview(l)">
                Submit for review
              </button>
              <NuxtLink v-if="l.status === 'Active'" :to="`/property/${l.id}`" class="btn btn-navy btn-sm" target="_blank">
                View on Site ↗
              </NuxtLink>
            </div>
          </div>
        </div>
      </section>


      <!-- ================= TAB: OFFERS ================= -->
      <section v-else-if="activeTab === 'offers'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Negotiation Pipeline</p>
            <h2 class="ws-section-title">Offers ({{ clientOffers.length }})</h2>
            <p class="ws-section-sub">Offer amounts and terms recorded for your listings. Offers do not process payments.</p>
          </div>
        </div>

        <div class="ws-cards-stack">
          <div v-for="o in clientOffers" :key="o.id" class="ws-card ws-offer-card">
            <div class="ws-offer-top">
              <div>
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="ws-badge ws-badge-navy">{{ o.id }}</span>
                  <span :class="['ws-badge', o.status === 'Accepted' ? 'ws-badge-green' : o.status === 'Countered' ? 'ws-badge-blue' : ['Declined', 'Withdrawn'].includes(o.status) ? 'ws-badge-outline' : 'ws-badge-orange']">{{ o.status }}</span>
                  <small style="color:var(--muted)">Submitted {{ fmtDate(o.submittedAt) }}</small>
                </div>
                <h3 style="font-size:17px;color:var(--ink);font-weight:700;margin-top:6px">{{ o.property }}</h3>
                <p style="font-size:13px;color:var(--muted)">Buyer: <b style="color:var(--navy)">{{ o.buyer }}</b><template v-if="o.buyerPhone"> · {{ o.buyerPhone }}</template></p>
              </div>
              <div class="ws-offer-pricing">
                <small style="color:var(--muted);text-transform:uppercase;font-size:11px;font-weight:700">Client offer</small>
                <div class="ws-offer-amt">{{ peso(o.offeredAmount) }}{{ o.listing === 'rent' ? '/ mo' : '' }}</div>
                <span style="font-size:11.5px;color:var(--muted)">Asking: {{ peso(o.askingPrice) }}{{ o.listing === 'rent' ? '/ mo' : '' }}</span>
              </div>
            </div>
            <div class="ws-offer-details-box">
              <div v-if="o.message" class="ws-offer-term"><span>Client note:</span><b>{{ o.message }}</b></div>
              <div v-if="o.counterAmount" class="ws-offer-term"><span>Your counteroffer:</span><b>{{ peso(o.counterAmount) }}{{ o.listing === 'rent' ? '/ mo' : '' }}</b></div>
            </div>
            <div v-if="o.status === 'Pending' || o.status === 'Countered'" class="ws-offer-actions">
              <button v-if="o.status === 'Pending'" class="btn btn-navy btn-sm" @click="replyToClientOffer(o.id, 'Accepted')">Accept</button>
              <template v-if="o.status === 'Pending'">
                <input v-model="counterDraft[o.id]" class="input" style="max-width:180px" type="number" min="1" :placeholder="o.listing === 'rent' ? 'Counter rent / month' : 'Counter price'" :aria-label="`Counteroffer for ${o.property}`" />
                <button class="btn btn-ghost btn-sm" @click="counterClientOffer(o)">Send counteroffer</button>
              </template>
              <button class="btn btn-soft btn-sm" @click="replyToClientOffer(o.id, 'Declined')">Decline</button>
            </div>
          </div>
          <p v-if="!clientOffers.length && !offerStore.error" class="x-empty">No offers have been submitted for your listings.</p>
          <p v-if="offerStore.error" class="alert error" role="alert">{{ offerStore.error }}</p>
        </div>
      </section>

      <!-- ================= TAB: PROFILE ================= -->
      <section v-else-if="activeTab === 'profile'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Professional Credentials</p>
            <h2 class="ws-section-title">Agent Profile &amp; Verification</h2>
            <p class="ws-section-sub">Update public profile details and manage your professional verification submission.</p>
          </div>
        </div>
        <ProfileEditor style="margin-bottom:16px" />

        <div class="ws-grid2 ws-grid2-wide">
          <div class="ws-card">
            <h3 class="ws-card-title">Verification status</h3>
            <p style="margin-top:12px">{{ verified ? 'Your PRC verification is approved by BahayHub.' : 'Your PRC verification is not approved yet.' }}</p>
            <p class="x-muted" style="margin-top:8px">License numbers and documents are managed in the Verification tab and are not editable as public profile fields.</p>
            <button class="btn btn-ghost btn-sm" style="margin-top:14px" @click="activeTab = 'verification'">Open verification</button>
          </div>
          <div class="ws-card">
            <h3 class="ws-card-title">Workspace totals</h3>
            <div class="ws-coverage-stats">
              <div class="ws-coverage-row"><span>Active listings</span><b>{{ myListings.filter(listing => listing.status === 'Active').length }}</b></div>
              <div class="ws-coverage-row"><span>Viewings</span><b>{{ appointments.length }}</b></div>
              <div class="ws-coverage-row"><span>Offers</span><b>{{ clientOffers.length }}</b></div>
            </div>
          </div>
        </div>
      </section>

      </Transition>
    </div>
  </div>
  </div>
</template>
