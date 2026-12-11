<script setup lang="ts">
import { apiRequest } from '~/utils/api'

definePageMeta({ middleware: 'auth', ssr: false })
useHead({ title: 'Admin Workspace | BahayHub Butuan' })

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()
const creds = useCredentialStore()
const idChecks = useIdCheckStore()
const msgStore = useMessageStore()
const propertyStore = usePropertyStore()
const offerStore = useOfferStore()
const agentDirectory = useAgentDirectoryStore()
const adminLoadErrors = ref<string[]>([])

// Guard admin workspace
watch(() => auth.user, u => {
  if (u && u.role !== 'admin') router.replace('/account')
  if (!u) router.replace('/login?role=admin')
}, { immediate: true })

if (auth.user?.role === 'admin' && auth.accessToken) {
  try { await auth.loadUsers() } catch (error) { adminLoadErrors.value.push(error instanceof Error ? error.message : 'Users could not be loaded.') }
  try { await creds.loadQueue(auth.accessToken) } catch (error) { adminLoadErrors.value.push(error instanceof Error ? error.message : 'Agent verification records could not be loaded.') }
  try { await idChecks.loadQueue(auth.accessToken) } catch (error) { adminLoadErrors.value.push(error instanceof Error ? error.message : 'Buyer verification records could not be loaded.') }
  await agentDirectory.load()
  if (agentDirectory.error) adminLoadErrors.value.push(agentDirectory.error)
  await propertyStore.load()
  if (propertyStore.error) adminLoadErrors.value.push(propertyStore.error)
  await propertyStore.loadReviewQueue(auth.accessToken)
  if (propertyStore.reviewQueueError) adminLoadErrors.value.push(propertyStore.reviewQueueError)
  try { await propertyStore.loadAppointments(auth.accessToken) } catch (error) { adminLoadErrors.value.push(error instanceof Error ? error.message : 'Appointments could not be loaded.') }
  await offerStore.load(auth.accessToken)
  if (offerStore.error) adminLoadErrors.value.push(offerStore.error)
}

const tabs = [
  { id: 'overview',       label: 'Overview' },
  { id: 'agents',         label: 'Agents' },
  { id: 'listing-review', label: 'Listing review' },
  { id: 'appts-offers',   label: 'Appointments / Offers' },
  { id: 'verification',   label: 'Verification' },
  { id: 'messages',       label: 'Messages' },
  { id: 'profile',        label: 'Profile' },
  { id: 'activity',       label: 'Activity' },
]
const activeTab = ref(tabs.some(t => t.id === route.query.tab) ? String(route.query.tab) : 'overview')
// notification links (/admin?tab=...) switch tabs even when this page is already open
watch(() => route.query.tab, t => {
  if (!tabs.some(x => x.id === t) || activeTab.value === t) return
  activeTab.value = String(t)
  if (!route.query.focus) window.scrollTo({ top: 0, behavior: 'smooth' }) // a focused row scrolls itself into view
})
// clicking a tab writes it to the URL, so a notification that links to any tab is always a real navigation
watch(activeTab, t => {
  ui.workspaceActiveTab = t
  if (route.query.tab !== t) router.replace({ query: { tab: t } })
}, { immediate: true })

const HERO: Record<string, [string, string]> = {
  verification: ['Verify agent licenses.', 'Review PRC license submissions and approve or reject each application.'],
  profile: ['Your profile', 'Your photo and details as agents and clients see them in messages.'],
  messages: ['Messages', 'Talk with agents and clients. Conversations stay in this browser.']
}
const heroTitle = computed(() => HERO[activeTab.value]?.[0] ?? 'Keep the Butuan workspace moving.')
const heroSub = computed(() => HERO[activeTab.value]?.[1] ?? 'Coordinate client inquiry routing, agent verification, listing review moderation, and viewing schedules from one centralized hub.')
const adminHour = new Date().getHours()
const adminGreeting = adminHour < 12 ? 'Good morning' : adminHour < 18 ? 'Good afternoon' : 'Good evening'
const adminFirstName = computed(() => auth.user?.name.split(' ')[0] ?? 'Admin')
// ---- Overview summary: everything at a glance, each item links to where it is handled
const face = useFace()
const overviewKpis = computed(() => [
  { l: 'Published listings', v: publishedCount.value, s: 'Live property listings', i: 'building', to: '/admin?tab=listing-review' },
  { l: 'Listings to review', v: reviewCount.value, s: 'Agent submissions awaiting review', i: 'clock', to: '/admin?tab=listing-review' },
  { l: 'Appointments', v: adminAppts.value.length, s: 'Records returned by the API', i: 'calendar', to: '/admin?tab=appts-offers' },
  { l: 'Offers', v: adminOffers.value.length, s: 'Records returned by the API', i: 'cash', to: '/admin?tab=appts-offers' }
])
const attention = computed(() => [
  { label: 'PRC licenses to review', count: creds.pendingCredentialsCount, to: '/admin?tab=verification', icon: 'shield', urgent: true },
  { label: 'Buyer IDs to review', count: idChecks.pendingIdChecksCount, to: '/admin?tab=verification', icon: 'user', urgent: true },
  { label: 'Listings awaiting review', count: reviewCount.value, to: '/admin?tab=listing-review', icon: 'home' },
  { label: 'Unread messages', count: msgStore.unread(auth.user), to: '/admin?tab=messages', icon: 'chat' }
])
const queue = computed(() => [
  ...creds.items.filter(c => c.status === 'Pending review').map(c => ({ id: c.agentId, name: c.fullName, kind: 'PRC license' })),
  ...idChecks.items.filter(c => c.status === 'Pending review').map(c => ({ id: c.userId, name: nameOf(c.userId, c.fullName), kind: 'Buyer ID' }))
])

const badgeOf = (id: string) => id === 'listing-review' ? reviewCount.value
  : id === 'verification' ? creds.pendingCredentialsCount + idChecks.pendingIdChecksCount : id === 'messages' ? msgStore.unread(auth.user) : 0
// --- Admin Reactive State ---

// 1. Registered Agents
interface RegisteredAgent {
  id: string
  name: string
  email: string
  phone: string
  license: string
  specialization: string
  verified: boolean
  activeListings: number
  closedDeals: number
  rating: number
}

const agentsList = computed<RegisteredAgent[]>(() => auth.users
  .filter(user => user.role === 'agent')
  .map(user => {
    const publicAgent = agentDirectory.items.find(agent => String(agent.id) === user.id)
    const credential = creds.of(user.id)
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || 'Not provided',
      license: credential?.prcLicenseNo || (credential ? credential.status : 'No application'),
      specialization: user.title || 'Agent profile',
      verified: creds.isVerified(user.id),
      activeListings: publicAgent?.activeListings ?? 0,
      closedDeals: publicAgent?.closedDeals ?? 0,
      rating: publicAgent?.rating ?? 0
    }
  }))

function openAgentVerification() {
  activeTab.value = 'verification'
}

const showAddAgentModal = ref(false)
const newAgentForm = reactive({
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: ''
})

async function addAgent() {
  if (!newAgentForm.firstName.trim() || !newAgentForm.lastName.trim() || !newAgentForm.email.trim() || newAgentForm.password.length < 8) {
    ui.toast('Enter the agent’s name, email, and a password of at least 8 characters.', 'error')
    return
  }
  try {
    await auth.createAgent({
      firstName: newAgentForm.firstName.trim(),
      lastName: newAgentForm.lastName.trim(),
      email: newAgentForm.email,
      password: newAgentForm.password,
      phone: newAgentForm.phone.trim() || undefined
    })
    ui.toast('Agent account created. Verification is managed separately.', 'success')
    showAddAgentModal.value = false
    Object.assign(newAgentForm, { firstName: '', lastName: '', email: '', phone: '', password: '' })
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The agent account could not be created.', 'error')
  }
}

// Listing Review Queue
interface ModerationListing {
  id: string
  title: string
  location: string
  price: string
  type: string
  submittedBy: string
  submittedDate: string
  status: 'Awaiting Review' | 'Approved & Published' | 'Needs Revision' | 'Rejected'
  notes: string
}

const viewListing = ref('')
const curListing = computed(() => moderationListings.value.find(l => l.id === viewListing.value))
const moderationNotes = reactive<Record<string, string>>({})
const moderationListings = computed<ModerationListing[]>(() => propertyStore.reviewQueue.map(property => ({
  id: property.id,
  title: property.title,
  location: property.location,
  price: `₱${property.price.toLocaleString('en-PH')}${property.listing === 'rent' ? ' / mo' : ''}`,
  type: property.type,
  submittedBy: property.agent.name,
  submittedDate: property.createdAt ? new Date(property.createdAt).toLocaleDateString('en-PH') : 'Date not provided',
  status: 'Awaiting Review',
  notes: property.moderationNote || ''
})))

const modFilter = ref<string>('All')
const filteredModeration = computed(() => {
  if (modFilter.value === 'All') return moderationListings.value
  return moderationListings.value.filter(l => l.status === modFilter.value)
})

async function setListingStatus(item: ModerationListing, s: ModerationListing['status'] | 'Approved & Published' | 'Needs Revision' | 'Rejected') {
  const status = s === 'Approved & Published' ? 'published' : s === 'Needs Revision' ? 'needs_revision' : s === 'Rejected' ? 'rejected' : null
  if (!status || !auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  const note = moderationNotes[item.id] ?? ''
  if ((status === 'needs_revision' || status === 'rejected') && note.trim().length < 3) {
    ui.toast('Enter a review note of at least 3 characters.', 'error')
    return
  }
  try {
    await propertyStore.moderateListing(item.id, status, note, auth.accessToken)
    ui.toast(status === 'published' ? 'Listing published.' : `Listing marked ${s.toLowerCase()}.`, 'success')
    if (viewListing.value === item.id) viewListing.value = ''
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The listing could not be reviewed.', 'error')
  }
}

// 4. Appointments & Offers Monitor
interface AdminAppointment {
  id: string
  client: string
  agent: string
  property: string
  date: string
  time: string
  status: string
}

function adminAppointmentDateLabel(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(year, month - 1, day))
}

const adminAppts = computed<AdminAppointment[]>(() => propertyStore.appointments.map(appointment => {
  const date = new Date(appointment.scheduledAt)
  const parts = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date)
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? ''
  const property = propertyStore.items.find(item => item.id === appointment.propertyId)
  return {
    id: String(appointment.id),
    client: appointment.clientName,
    agent: property?.agent.name || 'Agent',
    property: appointment.title,
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(date),
    status: appointment.status
  }
}))

async function updateAdminAppointment(id: string, status: 'confirmed' | 'completed') {
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  try {
    await propertyStore.updateAppointment(Number(id), status, auth.accessToken)
    ui.toast(`Appointment marked ${status}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The appointment could not be updated.', 'error')
  }
}

interface AdminOffer {
  id: string
  property: string
  buyer: string
  agent: string
  askingPrice: string
  offeredAmount: string
  status: 'Pending' | 'Countered' | 'Accepted' | 'Declined' | 'Withdrawn'
}

const adminOffers = computed<AdminOffer[]>(() => offerStore.items.map(offer => {
  const rent = offer.listing === 'rent'
  return {
    id: offer.id,
    property: offer.property,
    buyer: offer.buyer,
    agent: offer.agent,
    askingPrice: `₱${offer.askingPrice.toLocaleString('en-PH')}${rent ? ' / mo' : ''}`,
    offeredAmount: `₱${offer.offeredAmount.toLocaleString('en-PH')}${rent ? ' / mo' : ''}`,
    status: offer.status
  }
}))

const apptsOffersMode = ref<'viewings' | 'offers'>('viewings')

// 5. Activity Audit Log
interface ActivityEvent {
  id: string
  category: string
  title: string
  time: string
  badgeColor: string
}

interface ApiActivityEvent {
  id: number
  category: string
  action: string
  message: string
  link?: string | null
  createdAt: string
}

const activityEvents = ref<ActivityEvent[]>([])
const activityError = ref('')
if (auth.accessToken) {
  try {
    const records = await apiRequest<ApiActivityEvent[]>('/admin/activity?limit=100&page=1', { token: auth.accessToken })
    activityEvents.value = records.map(record => ({
      id: String(record.id),
      category: record.category.charAt(0).toUpperCase() + record.category.slice(1),
      title: record.message,
      time: new Date(record.createdAt).toLocaleString('en-PH'),
      badgeColor: record.category === 'agents' || record.category === 'verification' ? 'green' : record.category === 'listings' ? 'blue' : record.category === 'system' ? 'navy' : 'orange'
    }))
  } catch (error) {
    activityError.value = error instanceof Error ? error.message : 'The activity log could not be loaded.'
  }
}

const activityFilter = ref<string>('All')
const filteredActivity = computed(() => {
  if (activityFilter.value === 'All') return activityEvents.value
  return activityEvents.value.filter(e => e.category === activityFilter.value)
})

async function exportAuditLog() {
  const jsonStr = JSON.stringify(activityEvents.value, null, 2)
  try {
    if (!navigator.clipboard) throw new Error('Clipboard access is unavailable in this browser.')
    await navigator.clipboard.writeText(jsonStr)
    ui.toast('Audit log copied to clipboard as JSON!', 'success')
  } catch (error) {
    console.error('Unable to copy the audit log:', error)
    ui.toast('Could not copy the audit log. Check clipboard permissions and try again.', 'error')
  }
}

// Stats computed
const publishedCount = computed(() => propertyStore.items.length)
const reviewCount = computed(() => propertyStore.reviewQueue.length)
const verifiedCredentialCount = computed(() => creds.items.filter(c => creds.isVerified(c.agentId)).length)
const tabsWithBadges = computed(() => tabs.map(t => ({ ...t, badge: badgeOf(t.id) })))
watch(tabsWithBadges, value => { ui.workspaceTabs = value }, { immediate: true })
</script>

<template>
  <div v-if="auth.user && auth.user.role === 'admin'" class="ws-page ws-app-layout ws-admin-layout">
    <WorkspaceSidebar role="admin" :tabs="tabsWithBadges" :active-tab="activeTab" @select="activeTab = $event" />
    <div class="ws-main">

    <!-- Hero Banner -->
    <div class="ws-hero">
      <div class="ws-hero-brandmark" aria-hidden="true"><Logo :size="26" /></div>
      <div class="wrap ws-hero-in">
        <div class="ws-hero-left">
          <p class="ws-eyebrow">Admin Workspace <span class="ws-dot">·</span> Butuan City Executive</p>
          <Transition name="swap" mode="out-in">
            <div :key="heroTitle">
              <h1 class="ws-title ws-title-lg">{{ heroTitle }}</h1>
              <p class="ws-sub">{{ heroSub }}</p>
            </div>
          </Transition>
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
            <span v-if="badgeOf(tab.id) > 0" class="ws-tab-badge">{{ badgeOf(tab.id) }}</span>
          </button>
        </nav>
      </div>
    </div>

    <!-- Main Workspace Content -->
    <div class="wrap ws-body">
      <SituationNotice />
      <div v-if="adminLoadErrors.length" class="alert error" role="alert">
        <p v-for="(error, index) in adminLoadErrors" :key="index">{{ error }}</p>
      </div>
      <ContextDrawer :open="!!curListing" :title="curListing?.title ?? ''" :eyebrow="curListing?.id" @close="viewListing = ''">
        <template v-if="curListing">
          <dl class="x-dl">
            <div><dt>Status</dt><dd>{{ curListing.status }}</dd></div>
            <div><dt>Location</dt><dd>{{ curListing.location }}</dd></div>
            <div><dt>Type</dt><dd>{{ curListing.type }}</dd></div>
            <div><dt>Asking price</dt><dd>{{ curListing.price }}</dd></div>
            <div><dt>Submitted</dt><dd>{{ curListing.submittedDate }}</dd></div>
            <div><dt>Agent</dt><dd>{{ curListing.submittedBy }} <VerifiedBadge v-if="creds.isVerifiedName(curListing.submittedBy)" /><span v-else class="x-muted">(not PRC verified)</span></dd></div>
          </dl>
          <p class="ws-card-eyebrow" style="margin:16px 0 6px">Compliance notes</p>
          <p>{{ curListing.notes }}</p>
          <p class="ws-card-eyebrow" style="margin:16px 0 6px">Document package</p>
          <ul class="x-files">
            <li v-for="d in ['Transfer Certificate of Title', 'Tax declaration', 'Latest real property tax receipt', 'Authority to sell']" :key="d"><span>{{ d }}</span><b>on file</b></li>
          </ul>
        </template>
      </ContextDrawer>
      <Transition name="swap" mode="out-in">

      <!-- ================= TAB: OVERVIEW ================= -->

      <section v-if="activeTab === 'overview'" class="ws-panel-fade x-ov x-dashboard">
        <div class="x-dashboard-heading">
          <div>
            <p class="ws-section-eyebrow">Admin dashboard · Butuan City</p>
            <h2>{{ adminGreeting }}, {{ adminFirstName }}.</h2>
            <p class="ws-section-sub">Live listing, appointment, offer, and verification records from the BahayHub API.</p>
          </div>
          <NuxtLink to="/admin?tab=listing-review" class="btn btn-orange btn-sm">Review listings →</NuxtLink>
        </div>

        <AttentionStrip :items="attention" />

        <p class="x-ov-label">Live records</p>
        <div class="ws-stats">
          <NuxtLink v-for="(k, i) in overviewKpis" :key="k.l" v-reveal="i" :to="k.to" class="ws-stat clickable">
            <div class="ws-stat-top"><span class="ws-stat-label">{{ k.l }}</span><span class="ws-stat-icon"><Icon :name="k.i" /></span></div>
            <div class="ws-stat-val" :class="{ 'x-orange': k.o }"><CountUp :value="k.v" :fmt="k.n ? String : undefined" /></div>
            <div class="ws-stat-sub">{{ k.s }}</div>
          </NuxtLink>
        </div>

        <div class="ws-card" style="margin-bottom:18px">
          <p class="ws-card-eyebrow">Not available in the connected API</p>
          <h3 class="ws-card-title">Payments, commissions, and sales analytics</h3>
          <p class="ws-card-sub">These features are hidden until the backend provides payment records and processing endpoints.</p>
        </div>

        <div class="x-ov-3">
          <div class="ws-card">
            <div class="ws-card-header" style="margin-bottom:6px">
              <div><p class="ws-card-eyebrow">Verification</p><h3 class="ws-card-title">Waiting for a decision</h3></div>
              <NuxtLink to="/admin?tab=verification" class="ws-link-btn">Review →</NuxtLink>
            </div>
            <NuxtLink v-for="q in queue" :key="q.id" :to="`/admin?tab=verification&focus=${q.id}`" class="x-mini-row">
              <span class="x-who"><img v-if="face(q.id)" :src="face(q.id)" alt="" class="x-ava" /><span><b>{{ q.name }}</b><small>{{ q.kind }}</small></span></span>
              <span class="x-pill pending">Pending</span>
            </NuxtLink>
            <p v-if="!queue.length" class="x-empty" style="padding:14px 0">Nothing to review. All licenses and IDs are decided.</p>
            <div class="ws-coverage-stats" style="margin-top:8px">
              <div class="ws-coverage-row"><span>Verified agents</span><b>{{ verifiedCredentialCount }} / {{ creds.items.length }}</b></div>
              <div class="ws-coverage-row"><span>Verified buyers</span><b>{{ idChecks.items.filter(c => c.status === 'Verified').length }} / {{ idChecks.items.length }}</b></div>
            </div>
          </div>
          <RecentFeed />
        </div>

        <p class="x-ov-label">Day-to-day</p>
        <!-- Stat Cards -->
        <div class="ws-stats ws-stats-4">
          <div class="ws-stat clickable" @click="activeTab = 'listing-review'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Published listings</span>
              <span class="ws-stat-icon"><Icon name="building" /></span>
            </div>
            <div class="ws-stat-val">{{ publishedCount }}</div>
            <div class="ws-stat-sub">Active in Butuan City directory</div>
          </div>

          <div class="ws-stat clickable" @click="activeTab = 'listing-review'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Awaiting review</span>
              <span class="ws-stat-icon"><Icon name="clock" /></span>
            </div>
            <div class="ws-stat-val">{{ reviewCount }}</div>
            <div class="ws-stat-sub">Submitted by local agents</div>
          </div>

          <div class="ws-stat clickable" @click="activeTab = 'verification'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Agents verified</span>
              <span class="ws-stat-icon"><Icon name="shield" /></span>
            </div>
            <div class="ws-stat-val">{{ verifiedCredentialCount }} / {{ creds.items.length }}</div>
            <div class="ws-stat-sub">Active PRC licenses checked</div>
          </div>

        </div>

        <!-- Main Grid -->
        <div class="ws-grid2 ws-grid2-wide">

          <!-- Local Coverage -->
          <div class="ws-card ws-coverage">
            <p class="ws-card-eyebrow">Local Coverage</p>
            <h3 class="ws-card-title">Butuan City</h3>
            <p class="ws-card-sub" style="margin-bottom:14px">Records are limited to Butuan City. Admin actions are saved in this browser and update live.</p>
            <div class="ws-map-real"><iframe title="Map of Butuan City" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=125.47%2C8.89%2C125.60%2C8.99&amp;layer=mapnik&amp;marker=8.9475%2C125.5406" /></div>
            <div class="ws-coverage-stats">
              <div class="ws-coverage-row"><span>Total Audit Events</span><b>{{ activityEvents.length }}</b></div>
              <div class="ws-coverage-row"><span>Agent profiles</span><b>{{ agentsList.length }}</b></div>
              <div class="ws-coverage-row"><span>Platform Viewings</span><b>{{ adminAppts.length }}</b></div>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: AGENTS ================= -->
      <section v-else-if="activeTab === 'agents'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Professional Directory</p>
            <h2 class="ws-section-title">Registered Butuan Agents ({{ agentsList.length }})</h2>
            <p class="ws-section-sub">PRC real estate broker verification, active assignments, and production metrics.</p>
          </div>
          <button class="btn btn-orange btn-sm" @click="showAddAgentModal = true">+ Register New Agent</button>
        </div>

        <!-- Add Agent Inline / Modal -->
        <div v-if="showAddAgentModal" class="ws-card ws-form-card" style="margin-bottom:20px">
          <div class="ws-card-header">
            <h3>Register New Real Estate Agent</h3>
            <button class="btn btn-ghost btn-sm" @click="showAddAgentModal = false">Cancel</button>
          </div>
          <form class="ws-form-grid" @submit.prevent="addAgent">
            <div class="form-row">
              <label>First name</label>
              <input v-model="newAgentForm.firstName" class="input" maxlength="60" required />
            </div>
            <div class="form-row">
              <label>Last name</label>
              <input v-model="newAgentForm.lastName" class="input" maxlength="60" required />
            </div>
            <div class="form-row">
              <label>Email Address</label>
              <input v-model="newAgentForm.email" type="email" class="input" required />
            </div>
            <div class="form-row">
              <label>Phone Number</label>
              <input v-model="newAgentForm.phone" class="input" />
            </div>
            <div class="form-row">
              <label>Temporary password</label>
              <input v-model="newAgentForm.password" type="password" class="input" minlength="8" maxlength="72" autocomplete="new-password" required />
            </div>
            <div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px;margin-top:10px">
              <button type="button" class="btn btn-ghost btn-sm" @click="showAddAgentModal = false">Cancel</button>
              <button type="submit" class="btn btn-navy btn-sm">Save Agent</button>
            </div>
          </form>
        </div>

        <div class="ws-grid2">
          <div v-for="a in agentsList" :key="a.id" class="ws-card ws-agent-item-card">
            <div class="ws-agent-header">
              <div class="avatar" style="width:48px;height:48px;font-size:18px">{{ a.name.split(' ').map(n => n[0]).join('') }}</div>
              <div style="flex:1">
                <div style="display:flex;align-items:center;gap:8px">
                  <h3 style="font-size:16px;font-weight:700;color:var(--ink)">{{ a.name }}</h3>
                  <span :class="['ws-badge', a.verified ? 'ws-badge-green' : 'ws-badge-orange']">
                    {{ a.verified ? 'Verified' : 'Pending' }}
                  </span>
                </div>
                <p style="font-size:12.5px;color:var(--navy);font-weight:600">{{ a.license }}</p>
                <p style="font-size:12px;color:var(--muted)">{{ a.specialization }}</p>
              </div>
            </div>

            <div class="ws-agent-metrics-row">
              <div class="ws-agent-metric"><span>Active Listings</span><b>{{ a.activeListings }}</b></div>
              <div class="ws-agent-metric"><span>Closed Deals</span><b>{{ a.closedDeals }}</b></div>
              <div class="ws-agent-metric"><span>Client Rating</span><b v-if="a.rating > 0">{{ a.rating }} / 5</b><b v-else>No reviews</b></div>
            </div>

            <div class="ws-agent-contact-box">
              <span><Icon name="mail" /> {{ a.email }}</span>
              <span><Icon name="phone" /> {{ a.phone }}</span>
            </div>

            <div class="ws-agent-actions">
              <button class="btn btn-navy btn-sm" @click="openAgentVerification">
                Review verification
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: LISTING REVIEW ================= -->
      <section v-else-if="activeTab === 'listing-review'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Listing Moderation</p>
            <h2 class="ws-section-title">Listing Review Queue ({{ filteredModeration.length }})</h2>
            <p class="ws-section-sub">Review agent-submitted listings before they are published.</p>
          </div>
          <div class="ws-filter-pills">
            <button
              v-for="f in ['All', 'Awaiting Review', 'Approved & Published', 'Needs Revision']" :key="f"
              :class="['pill', { 'active-pill': modFilter === f }]"
              :aria-pressed="modFilter === f"
              @click="modFilter = f"
            >
              {{ f }}
            </button>
          </div>
        </div>

        <p class="x-muted" style="margin-bottom:18px">Only agent-submitted listings enter this review queue. Owner-submitted listing intake is not available in the current API.</p>

        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Agent listings</p>
            <h3 class="ws-card-title">Agent listing submissions ({{ filteredModeration.length }})</h3>
          </div>
        </div>
        <div class="ws-cards-stack">
          <div v-for="l in filteredModeration" :key="l.id" class="ws-card ws-mod-card">
            <div class="ws-mod-top">
              <div>
                <span class="ws-badge ws-badge-navy">{{ l.id }}</span>
                <span :class="['ws-badge', l.status === 'Approved & Published' ? 'ws-badge-green' : l.status === 'Awaiting Review' ? 'ws-badge-orange' : 'ws-badge-blue']" style="margin-left:6px">
                  {{ l.status }}
                </span>
                <h3 style="font-size:17px;font-weight:700;color:var(--ink);margin-top:6px">{{ l.title }}</h3>
                <p style="font-size:13px;color:var(--muted)"><Icon name="pin" /> {{ l.location }} · {{ l.type }} · Submitting Agent: <b style="color:var(--navy)">{{ l.submittedBy }}</b></p>
              </div>

              <div class="ws-mod-price">
                <span style="font-size:18px;font-family:var(--font-head);font-weight:800;color:var(--ink)">{{ l.price }}</span>
                <small style="color:var(--muted)">Submitted {{ l.submittedDate }}</small>
              </div>
            </div>

            <div class="ws-mod-notes">
              <b>Compliance Notes:</b> {{ l.notes }}
            </div>

            <div class="form-row" style="margin-top:12px">
              <label :for="`review-note-${l.id}`">Reviewer note (required for revision or rejection)</label>
              <input :id="`review-note-${l.id}`" v-model="moderationNotes[l.id]" class="input" maxlength="500" />
            </div>
            <div class="ws-mod-actions">
              <button class="btn btn-navy btn-sm" @click="setListingStatus(l, 'Approved & Published')">
                Approve &amp; publish
              </button>
              <button class="btn btn-ghost btn-sm" @click="setListingStatus(l, 'Needs Revision')">
                Request revision
              </button>
              <button class="btn btn-soft btn-sm" @click="setListingStatus(l, 'Rejected')">
                Reject
              </button>
              <button class="btn btn-ghost btn-sm" style="margin-left:auto" @click="viewListing = l.id">
                View details &amp; docs
              </button>
            </div>
          </div>
        </div>
      </section>


      <!-- ================= TAB: APPOINTMENTS & OFFERS ================= -->
      <section v-else-if="activeTab === 'appts-offers'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Platform Transactions</p>
            <h2 class="ws-section-title">Platform Viewings &amp; Offers</h2>
            <p class="ws-section-sub">Appointments and offer records returned by the BahayHub API.</p>
          </div>
          <div class="seg x-filter-seg x-filter-seg-2" role="group">
            <button type="button" :aria-pressed="apptsOffersMode === 'viewings'" @click="apptsOffersMode = 'viewings'">
              Viewings ({{ adminAppts.length }})
            </button>
            <button type="button" :aria-pressed="apptsOffersMode === 'offers'" @click="apptsOffersMode = 'offers'">
              Offers ({{ adminOffers.length }})
            </button>
          </div>
        </div>

        <!-- Viewings Table -->
        <div v-if="apptsOffersMode === 'viewings'" class="ws-card">
          <h3 class="ws-card-title" style="margin-bottom:14px">Active Platform Tour Schedules</h3>
          <div class="ws-req-list">
            <div v-for="a in adminAppts" :key="a.id" class="ws-req-row">
              <div class="ws-req-info">
                <b>{{ a.property }}</b>
                <p>Client: {{ a.client }} · Assigned Agent: <b style="color:var(--navy)">{{ a.agent }}</b></p>
                <small style="color:var(--muted)"><Icon name="calendar" /> {{ adminAppointmentDateLabel(a.date) }} at {{ a.time }}</small>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <span :class="['ws-badge', a.status === 'Confirmed' ? 'ws-badge-green' : 'ws-badge-orange']">{{ a.status }}</span>
                <button v-if="a.status === 'Pending'" class="btn btn-ghost btn-sm" @click="updateAdminAppointment(a.id, 'confirmed')">Confirm</button>
                <button v-if="a.status === 'Confirmed'" class="btn btn-ghost btn-sm" @click="updateAdminAppointment(a.id, 'completed')">Mark complete</button>
              </div>
            </div>
            <p v-if="!adminAppts.length" class="x-empty">No appointments are currently recorded.</p>
          </div>
        </div>

        <!-- Offers Table -->
        <div v-else class="ws-card">
          <h3 class="ws-card-title" style="margin-bottom:14px">Platform Purchase &amp; Lease Offers</h3>
          <div class="ws-req-list">
            <div v-for="o in adminOffers" :key="o.id" class="ws-req-row">
              <div class="ws-req-info">
                <b>{{ o.property }}</b>
                <p>Buyer: {{ o.buyer }} · Agent: <b style="color:var(--navy)">{{ o.agent }}</b></p>
                <small style="color:var(--muted)">Asking: {{ o.askingPrice }}</small>
              </div>
              <div style="text-align:right">
                <div style="font-size:16px;font-weight:800;color:var(--navy);font-family:var(--font-head)">{{ o.offeredAmount }}</div>
                <span :class="['ws-badge', o.status === 'Accepted' ? 'ws-badge-green' : o.status === 'Countered' ? 'ws-badge-blue' : 'ws-badge-orange']" style="margin-top:4px">
                  {{ o.status }}
                </span>
              </div>
            </div>
            <p v-if="!adminOffers.length" class="x-empty">No offers are currently recorded.</p>
          </div>
        </div>
      </section>

      <!-- ================= TAB: ACTIVITY AUDIT ================= -->
      <div v-else-if="activeTab === 'verification'"><VerificationAdmin /><BuyerVerificationAdmin /></div>
      <MessagesPanel v-else-if="activeTab === 'messages'" />
      <ProfileEditor v-else-if="activeTab === 'profile'" />

      <section v-else-if="activeTab === 'activity'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Audit &amp; Compliance</p>
            <h2 class="ws-section-title">System Activity Log ({{ filteredActivity.length }})</h2>
            <p class="ws-section-sub">Chronological audit trail of admin actions, routing decisions, and status updates.</p>
          </div>
          <div class="ws-audit-controls">
            <div class="ws-filter-pills">
              <button
                v-for="f in ['All', 'Listings', 'Agents', 'Inquiries', 'Appointments', 'Reservations', 'Offers', 'Payments', 'Verification', 'System']" :key="f"
                :class="['pill', { 'active-pill': activityFilter === f }]"
                :aria-pressed="activityFilter === f"
                @click="activityFilter = f"
              >
                {{ f }}
              </button>
            </div>
            <button class="btn btn-ghost btn-sm ws-audit-export" @click="exportAuditLog">Copy JSON</button>
          </div>
        </div>

        <p v-if="activityError" class="alert error" role="alert">{{ activityError }}</p>
        <div class="ws-card">
          <div class="ws-activity-list">
            <div v-for="ev in filteredActivity" :key="ev.id" class="ws-activity-row">
              <span :class="['ws-badge', `ws-badge-${ev.badgeColor}`]">{{ ev.category }}</span>
              <div class="ws-activity-content">
                <p>{{ ev.title }}</p>
                <small>{{ ev.time }}</small>
              </div>
            </div>
            <p v-if="!filteredActivity.length && !activityError" class="x-empty">No activity records are available.</p>
          </div>
        </div>
      </section>

      </Transition>
    </div>
  </div>
  </div>
</template>
