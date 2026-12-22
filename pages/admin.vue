<script setup lang="ts">
import type { ClientRequest } from '~/stores/requests'
import type { OwnerListingStatus } from '~/stores/owner-listings'
import type { User } from '~/stores/auth'
import { apiRequest } from '~/utils/api'
import { calendarDateKey, calendarDays } from '~/utils/appointmentCalendar'

definePageMeta({ middleware: 'auth', ssr: false })
useHead({ title: 'Admin Workspace | BahayHub Butuan' })

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()
const pay = usePaymentStore()
const offerStore = useOfferStore()
const creds = useCredentialStore()
const idChecks = useIdCheckStore()
const msgStore = useMessageStore()
const requestStore = useRequestStore()
const ownerListingStore = useOwnerListingStore()
const propertyStore = usePropertyStore()
const agentDirectoryStore = useAgentDirectoryStore()
await agentDirectoryStore.load()

// Guard admin workspace
watch(() => auth.user, u => {
  if (u && u.role !== 'admin') router.replace('/account')
  if (!u) router.replace('/login?role=admin')
}, { immediate: true })

const tabs = [
  { id: 'overview',       label: 'Overview' },
  { id: 'users',          label: 'Users' },
  { id: 'client-reqs',   label: 'Client requests' },
  { id: 'agents',         label: 'Agents' },
  { id: 'listing-review', label: 'Listing review' },
  { id: 'appts-offers',   label: 'Appointments / Offers' },
  { id: 'payments',       label: 'Payment log' },
  { id: 'commission',     label: 'Commission summary' },
  { id: 'analytics',      label: 'Analytics' },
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
const refreshingAdmin = ref(false)
async function refreshAdminTab(tab = activeTab.value) {
  if (!auth.accessToken || refreshingAdmin.value) return
  refreshingAdmin.value = true
  try {
    if (tab === 'client-reqs') await requestStore.load(auth.accessToken, true)
    else if (tab === 'appts-offers') {
      await Promise.all([
        propertyStore.loadAppointments(auth.accessToken),
        offerStore.load(auth.accessToken, true)
      ])
    } else if (tab === 'verification') {
      await Promise.all([
        creds.loadQueue(auth.accessToken),
        idChecks.loadQueue(auth.accessToken)
      ])
    } else if (tab === 'listing-review') {
      await propertyStore.loadReviewQueue(auth.accessToken)
    }
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'Could not refresh records.', 'error')
  } finally {
    refreshingAdmin.value = false
  }
}
// clicking a tab writes it to the URL, so a notification that links to any tab is always a real navigation
watch(activeTab, t => {
  ui.workspaceActiveTab = t
  if (route.query.tab !== t) router.replace({ query: { tab: t } })
  if (import.meta.client && ['client-reqs', 'appts-offers', 'verification', 'listing-review'].includes(t)) {
    void refreshAdminTab(t)
  }
}, { immediate: true })

const HERO: Record<string, [string, string]> = {
  users: ['Manage user accounts.', 'Review client and agent accounts and handle password recovery.'],
  payments: ['Keep every sale on record.', 'Log every payment, update its status, and track the 10% commission.'],
  commission: ['Keep every sale on record.', 'See what each agent has earned from paid sales and rentals.'],
  analytics: ['Sales analytics', 'Paid sales, commission, and closed deals across every agent.'],
  verification: ['Verify agent licenses.', 'Review PRC license submissions and approve or reject each application.'],
  profile: ['Your profile', 'Your photo and details as agents and clients see them in messages.'],
  messages: ['Messages', 'Talk with agents and clients. Conversations stay in this browser.']
}
const heroTitle = computed(() => HERO[activeTab.value]?.[0] ?? 'Keep the Butuan workspace moving.')
const heroSub = computed(() => HERO[activeTab.value]?.[1] ?? 'Coordinate client inquiry routing, agent verification, listing review moderation, and viewing schedules from one centralized hub.')
const adminHour = new Date().getHours()
const adminGreeting = adminHour < 12 ? 'Good morning' : adminHour < 18 ? 'Good afternoon' : 'Good evening'
const adminFirstName = computed(() => auth.user?.name.split(' ')[0] ?? 'Admin')
const pendingPay = computed(() => pay.items.filter(p => p.status === 'Pending').length)
// ---- Overview summary: everything at a glance, each item links to where it is handled
const face = useFace()
const money = computed(() => totals(pay.items))
const sold = computed(() => paidSales(pay.items))
const overviewKpis = computed(() => [
  { l: 'Total paid', v: money.value.paidAmount, s: `${pay.items.filter(p => p.status === 'Paid').length} payments marked Paid`, i: 'cash', to: '/admin?tab=payments' },
  { l: 'Commission earned', v: money.value.earned, s: '10% of paid sales and rent', i: 'building', o: true, to: '/admin?tab=commission' },
  { l: 'Pending payments', v: money.value.pendingAmount, s: `${pendingPay.value} waiting to be marked Paid`, i: 'clock', to: '/admin?tab=payments' },
  { l: 'Closed sales', v: sold.value.length, s: `Average ${pesoShort(sold.value.length ? sold.value.reduce((n, p) => n + p.amount, 0) / sold.value.length : 0)} per sale`, i: 'check', n: true, to: '/admin?tab=analytics' }
])
const attention = computed(() => [
  { label: 'PRC licenses to review', count: creds.pendingCredentialsCount, to: '/admin?tab=verification', icon: 'shield', urgent: true },
  { label: 'Buyer IDs to review', count: idChecks.pendingIdChecksCount, to: '/admin?tab=verification', icon: 'user', urgent: true },
  { label: 'Payments pending', count: pendingPay.value, to: '/admin?tab=payments', icon: 'cash' },
  { label: 'Listings awaiting review', count: reviewCount.value, to: '/admin?tab=listing-review', icon: 'home' },
  { label: 'Open client requests', count: openReqCount.value, to: '/admin?tab=client-reqs', icon: 'list' },
  { label: 'Unread messages', count: msgStore.unread(auth.user), to: '/admin?tab=messages', icon: 'chat' }
])
const leaders = computed(() => [...new Set(pay.items.map(p => p.agent))]
  .map(a => ({ a, id: creds.items.find(c => c.fullName === a)?.agentId, ...totals(pay.items.filter(p => p.agent === a)) }))
  .sort((x, y) => y.earned - x.earned))
const recentPays = computed(() => [...pay.items].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 4))
const queue = computed(() => [
  ...creds.items.filter(c => c.status === 'Pending review').map(c => ({ id: c.agentId, name: c.fullName, kind: 'PRC license' })),
  ...idChecks.items.filter(c => c.status === 'Pending review').map(c => ({ id: c.userId, name: nameOf(c.userId, c.fullName), kind: 'Buyer ID' }))
])

const pendingApptsOffers = computed(() =>
  propertyStore.appointments.filter(a => a.status.toLowerCase() === 'pending').length
  + offerStore.items.filter(o => o.status === 'Pending').length
)
const badgeOf = (id: string) => id === 'client-reqs' ? openReqCount.value : id === 'listing-review' ? reviewCount.value
  : id === 'appts-offers' ? pendingApptsOffers.value
  : id === 'payments' ? pendingPay.value : id === 'verification' ? creds.pendingCredentialsCount + idChecks.pendingIdChecksCount : id === 'messages' ? msgStore.unread(auth.user) : 0
// --- Admin Reactive State ---

// 1. Registered Agents
interface RegisteredAgent {
  id: string
  name: string
  photoUrl?: string | null
  email: string
  phone: string
  license: string
  specialization: string
  verified: boolean
  activeListings: number
  closedDeals: number
  rating: string
}

const agentsList = computed<RegisteredAgent[]>(() => auth.users
  .filter(user => user.role === 'agent')
  .map(user => {
    const credential = creds.of(user.id)
    const publicProfile = agentDirectoryStore.items.find(agent => String(agent.id) === user.id)
    return {
      id: user.id,
      name: user.name,
      photoUrl: user.photoUrl || publicProfile?.photoUrl,
      email: user.email,
      phone: user.phone || 'Not provided',
      license: credential ? `${credential.licenseType} ${prcLabel(credential.prcLicenseNo)}` : 'License not submitted',
      specialization: user.title || 'Agent profile not set',
      verified: creds.isVerified(user.id),
      activeListings: publicProfile?.activeListings ?? propertyStore.items.filter(property => property.agent.id === user.id && property.status === 'available').length,
      closedDeals: publicProfile?.closedDeals ?? pay.items.filter(payment => payment.agentId === user.id && payment.status === 'Paid').length,
      rating: publicProfile?.reviewCount ? `${publicProfile.rating.toFixed(1)} (${publicProfile.reviewCount})` : 'Not rated'
    }
  }))

const manageableUsers = computed(() => auth.users.filter(user => user.role !== 'admin'))
const pendingPasswordResetId = ref('')
const resettingUserId = ref('')
const issuedTemporaryPassword = ref<{ name: string; value: string } | null>(null)
watch(activeTab, tab => {
  if (tab !== 'users') {
    pendingPasswordResetId.value = ''
    issuedTemporaryPassword.value = null
  }
})

async function resetUserPassword(user: User) {
  if (resettingUserId.value) return
  resettingUserId.value = user.id
  issuedTemporaryPassword.value = null
  try {
    const value = await auth.issueTemporaryPassword(user.id)
    issuedTemporaryPassword.value = { name: user.name, value }
    pendingPasswordResetId.value = ''
    ui.toast(`Temporary password issued for ${user.name}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The temporary password could not be issued.', 'error')
  } finally {
    resettingUserId.value = ''
  }
}

const showAddAgentModal = ref(false)
const newAgentForm = reactive({
  name: '',
  email: '',
  phone: '',
  password: ''
})

async function addAgent() {
  const [firstName, ...lastParts] = newAgentForm.name.trim().split(/\s+/)
  const lastName = lastParts.join(' ')
  if (!firstName || !lastName || !newAgentForm.email.trim() || newAgentForm.password.length < 8) {
    ui.toast('Enter the agent’s full name, email, and a temporary password of at least 8 characters.', 'error')
    return
  }
  try {
    const agent = await auth.createAgent({
      firstName,
      lastName,
      email: newAgentForm.email,
      password: newAgentForm.password,
      phone: newAgentForm.phone.trim() || undefined
    })
    ui.toast(`Agent account created for ${agent.name}.`, 'success')
    showAddAgentModal.value = false
    newAgentForm.name = ''
    newAgentForm.email = ''
    newAgentForm.phone = ''
    newAgentForm.password = ''
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The agent account could not be created.', 'error')
  }
}

// 2. Client Requests Master Queue
const requests = computed(() => requestStore.items)

const reqSearch = ref('')
const reqStatusFilter = ref<string>('All')

const filteredRequests = computed(() => {
  return requests.value.filter(r => {
    const matchStatus = reqStatusFilter.value === 'All' || r.statusTag === reqStatusFilter.value
    const matchSearch = !reqSearch.value.trim() ||
      r.id.toLowerCase().includes(reqSearch.value.toLowerCase()) ||
      r.client.toLowerCase().includes(reqSearch.value.toLowerCase()) ||
      r.property.toLowerCase().includes(reqSearch.value.toLowerCase())
    return matchStatus && matchSearch
  })
})

async function assignAgentToRequest(req: ClientRequest, agentName: string) {
  const assignedAgent = auth.users.find(user => user.role === 'agent' && user.name === agentName)
  if (agentName !== 'Unassigned' && !assignedAgent) {
    ui.toast('That agent account is unavailable. Refresh the directory and try again.', 'error')
    return
  }
  try {
    await requestStore.assignAgent(req.id, assignedAgent?.id ?? null, auth.accessToken)
    ui.toast(`Request ${req.id} assigned to ${agentName}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The request could not be assigned.', 'error')
  }
}

async function resolveRequest(req: ClientRequest) {
  try {
    await requestStore.updateStatus(req.id, 'Resolved', auth.accessToken)
    ui.toast(`Request ${req.id} marked as Resolved.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The request could not be resolved.', 'error')
  }
}

async function toggleRequestPriority(req: ClientRequest) {
  const priority = req.priority === 'Urgent' ? 'Normal' : 'Urgent'
  try {
    await requestStore.updatePriority(req.id, priority, auth.accessToken)
    ui.toast(`Priority set to ${priority}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The request priority could not be updated.', 'error')
  }
}

// 3. Listing Review Queue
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
const moderationListings = computed<ModerationListing[]>(() => propertyStore.reviewQueue.map(property => ({
  id: property.id,
  title: property.title,
  location: property.location,
  price: `${peso(property.price)}${property.listing === 'rent' ? ' / mo' : ''}`,
  type: property.type,
  submittedBy: property.agent.name,
  submittedDate: property.createdAt ? fmtDate(property.createdAt) : 'Date unavailable',
  status: 'Awaiting Review',
  notes: property.moderationNote || 'Submitted for admin review.'
})))

const modFilter = ref<string>('All')
const filteredModeration = computed(() => {
  if (modFilter.value === 'All') return moderationListings.value
  return moderationListings.value.filter(l => l.status === modFilter.value)
})

async function setListingStatus(item: ModerationListing, s: ModerationListing['status']) {
  const status = s === 'Approved & Published' ? 'published' : s === 'Needs Revision' ? 'needs_revision' : 'rejected'
  try {
    await propertyStore.moderateListing(item.id, status, '', auth.accessToken)
    ui.toast(s === 'Approved & Published' ? `Listing ${item.id} published.` : `Listing ${item.id} marked ${s}.`, s === 'Rejected' ? 'info' : 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The listing could not be reviewed.', 'error')
  }
}

const ownerReviewNotes = reactive<Record<string, string>>({})
const ownerAgentAssignments = reactive<Record<string, string>>({})
const assignableOwnerAgents = computed(() => auth.users
  .filter(user => user.role === 'agent' && creds.isVerified(user.id))
  .map(user => ({ id: user.id, name: user.name })))
function reviewOwnerSubmission(id: string, status: OwnerListingStatus) {
  const submission = ownerListingStore.items.find(item => item.id === id)
  if (!submission) return
  ownerListingStore.review(id, status, ownerReviewNotes[id] ?? '')
  ui.toast(`${submission.propertyTitle}: ${status}.`, status === 'Declined' ? 'info' : 'success')
}
function assignOwnerSubmission(id: string) {
  const submission = ownerListingStore.items.find(item => item.id === id)
  const agent = assignableOwnerAgents.value.find(user => user.id === ownerAgentAssignments[id])
  if (!submission || submission.status !== 'Approved for agent follow-up') {
    ui.toast('Approve the submission before assigning an agent.', 'error')
    return
  }
  if (!agent) {
    ui.toast('Choose a verified agent to assign this property to.', 'error')
    return
  }
  if (!ownerListingStore.assignAgent(id, agent.name)) {
    ui.toast('The agent could not be assigned to this submission.', 'error')
    return
  }
  ui.toast(`${submission.propertyTitle} assigned to ${agent.name} for follow-up. This browser-only submission was not published.`, 'success')
}

// 4. Appointments & Offers Monitor
interface AdminAppointment {
  id: string
  client: string
  phone: string
  agent: string
  property: string
  location: string
  date: string
  time: string
  scheduledAt: number
  status: 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled'
}

function manilaDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date)
  const part = (type: 'year' | 'month' | 'day') => parts.find(value => value.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function adminAppointmentDateLabel(value: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', options).format(new Date(year, month - 1, day))
}

const adminAppts = computed<AdminAppointment[]>(() => propertyStore.appointments.map(appointment => {
  const scheduledAt = new Date(appointment.scheduledAt)
  return {
    id: String(appointment.id),
    client: appointment.clientName,
    phone: appointment.clientPhone || '',
    agent: auth.users.find(user => user.id === appointment.agentId)?.name || 'Assigned property agent',
    property: appointment.title,
    location: appointment.location || 'Butuan City',
    date: manilaDateKey(scheduledAt),
    time: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(scheduledAt),
    scheduledAt: scheduledAt.getTime(),
    status: appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1) as AdminAppointment['status']
  }
}))

interface AdminOffer {
  id: string
  property: string
  buyer: string
  agent: string
  askingPrice: string
  offeredAmount: string
  date: string
  time: string
  submittedAt: number
  status: 'Pending Review' | 'Accepted' | 'Countered' | 'Declined' | 'Withdrawn'
}

const adminOffers = computed<AdminOffer[]>(() => offerStore.items.map(offer => {
  const submitted = new Date(offer.submittedAt)
  const validDate = !Number.isNaN(submitted.getTime())
  return {
    id: offer.id,
    property: offer.property,
    buyer: offer.buyer,
    agent: offer.agent,
    askingPrice: `${peso(offer.askingPrice)}${offer.listing === 'rent' ? ' / mo' : ''}`,
    offeredAmount: `${peso(offer.offeredAmount)}${offer.listing === 'rent' ? ' / mo' : ''}`,
    date: validDate ? manilaDateKey(submitted) : manilaDateKey(new Date()),
    time: validDate ? new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(submitted) : '',
    submittedAt: validDate ? submitted.getTime() : 0,
    status: offer.status === 'Pending' ? 'Pending Review' : offer.status
  }
}))

async function updateAdminAppointment(appointment: AdminAppointment, nextStatus: 'confirmed' | 'completed' | 'cancelled' = 'completed') {
  const current = propertyStore.appointments.find(item => String(item.id) === appointment.id)
  if (!current) return
  if (current.status.toLowerCase() === 'completed' || current.status.toLowerCase() === 'cancelled') return
  try {
    await propertyStore.updateAppointment(current.id, nextStatus, auth.accessToken)
    const label = nextStatus === 'confirmed' ? 'confirmed' : nextStatus === 'cancelled' ? 'cancelled' : 'marked completed'
    ui.toast(`Appointment ${label}.`, nextStatus === 'cancelled' ? 'info' : 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The appointment could not be updated.', 'error')
  }
}

const apptsOffersMode = ref<'viewings' | 'offers'>('viewings')
const adminScheduleView = ref<'calendar' | 'list'>('calendar')
const initialAdminManilaDate = manilaDateKey(new Date()).split('-').map(Number)
const adminCalendarMonth = ref(new Date(initialAdminManilaDate[0], initialAdminManilaDate[1] - 1, 1))
const selectedAdminDate = ref(manilaDateKey(new Date()))
const adminCalendarDays = computed(() => calendarDays(adminCalendarMonth.value.getFullYear(), adminCalendarMonth.value.getMonth()))
const adminCalendarMonthLabel = computed(() => new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric'
}).format(adminCalendarMonth.value))
const todayAdminDate = computed(() => manilaDateKey(new Date()))

const adminApptsByDate = computed(() => {
  const grouped = new Map<string, AdminAppointment[]>()
  for (const appointment of adminAppts.value) {
    const list = grouped.get(appointment.date) || []
    list.push(appointment)
    grouped.set(appointment.date, list)
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.scheduledAt - b.scheduledAt)
  }
  return grouped
})
const adminOffersByDate = computed(() => {
  const grouped = new Map<string, AdminOffer[]>()
  for (const offer of adminOffers.value) {
    const list = grouped.get(offer.date) || []
    list.push(offer)
    grouped.set(offer.date, list)
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => b.submittedAt - a.submittedAt)
  }
  return grouped
})
const selectedAdminAppts = computed(() => adminApptsByDate.value.get(selectedAdminDate.value) || [])
const selectedAdminOffers = computed(() => adminOffersByDate.value.get(selectedAdminDate.value) || [])

function adminDayCount(date: string) {
  return apptsOffersMode.value === 'viewings'
    ? (adminApptsByDate.value.get(date)?.length || 0)
    : (adminOffersByDate.value.get(date)?.length || 0)
}

function moveAdminCalendarMonth(amount: number) {
  const nextMonth = new Date(adminCalendarMonth.value.getFullYear(), adminCalendarMonth.value.getMonth() + amount, 1)
  adminCalendarMonth.value = nextMonth
  selectedAdminDate.value = calendarDateKey(nextMonth)
}

function showCurrentAdminCalendarMonth() {
  const today = manilaDateKey(new Date()).split('-').map(Number)
  adminCalendarMonth.value = new Date(today[0], today[1] - 1, 1)
  selectedAdminDate.value = manilaDateKey(new Date())
}

// 5. Activity Audit Log
interface ActivityEvent {
  id: string
  category: 'Listings' | 'Agents' | 'Inquiries' | 'Appointments' | 'Reservations' | 'Offers' | 'Payments' | 'Verification' | 'System'
  title: string
  time: string
  badgeColor: string
}

interface ApiActivityEvent {
  id: number
  category: string
  message: string
  createdAt: string
}

const categoryLabel = (category: string): ActivityEvent['category'] => {
  const label = category.charAt(0).toUpperCase() + category.slice(1).toLowerCase()
  return ['Listings', 'Agents', 'Inquiries', 'Appointments', 'Reservations', 'Offers', 'Payments', 'Verification'].includes(label)
    ? label as ActivityEvent['category']
    : 'System'
}
const activityEvents = ref<ActivityEvent[]>([])
const activityError = ref('')
onMounted(async () => {
  try {
    const records = await apiRequest<ApiActivityEvent[]>('/admin/activity?limit=100', { token: auth.accessToken })
    activityEvents.value = records.map(record => {
      const category = categoryLabel(record.category)
      const badgeColor = category === 'Agents' || category === 'Verification' ? 'green'
        : category === 'Listings' ? 'blue'
          : category === 'System' ? 'navy' : 'orange'
      return {
        id: String(record.id),
        category,
        title: record.message,
        time: new Date(record.createdAt).toLocaleString('en-PH'),
        badgeColor
      }
    })
  } catch (error) {
    activityError.value = error instanceof Error ? error.message : 'The activity log could not be loaded.'
  }
})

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
const publishedCount = computed(() => propertyStore.items.filter(property => property.moderationStatus === 'published').length)
const reviewCount = computed(() => propertyStore.reviewQueue.length + ownerListingStore.pendingCount)
const verifiedCredentialCount = computed(() => creds.items.filter(c => creds.isVerified(c.agentId)).length)
const openReqCount = computed(() => requests.value.filter(r => r.statusTag !== 'Resolved').length)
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
            <p class="ws-section-sub">Here’s your overview of sales, agent activity, and items that need attention.</p>
          </div>
          <NuxtLink to="/admin?tab=client-reqs" class="btn btn-orange btn-sm">Review client requests →</NuxtLink>
        </div>

        <AttentionStrip :items="attention" />

        <p class="x-ov-label">Money</p>
        <div class="ws-stats">
          <NuxtLink v-for="(k, i) in overviewKpis" :key="k.l" v-reveal="i" :to="k.to" class="ws-stat clickable">
            <div class="ws-stat-top"><span class="ws-stat-label">{{ k.l }}</span><span class="ws-stat-icon"><Icon :name="k.i" /></span></div>
            <div class="ws-stat-val" :class="{ 'x-orange': k.o }"><CountUp :value="k.v" :fmt="k.n ? String : undefined" /></div>
            <div class="ws-stat-sub">{{ k.s }}</div>
          </NuxtLink>
        </div>

        <div class="x-ov-2">
          <MiniTrend :payments="pay.items" to="/admin?tab=analytics" />
          <div class="ws-card">
            <div class="ws-card-header" style="margin-bottom:8px">
              <div><p class="ws-card-eyebrow">Top agents</p><h3 class="ws-card-title">Commission earned</h3></div>
              <NuxtLink to="/admin?tab=commission" class="ws-link-btn">Full summary →</NuxtLink>
            </div>
            <ol class="x-lead">
              <li v-for="(r, i) in leaders" :key="r.a">
                <span class="x-lead-rank">{{ i + 1 }}</span>
                <img v-if="face(r.id)" :src="face(r.id)" alt="" class="x-ava" /><span v-else class="x-ava x-ava-ph">{{ r.a[0] }}</span>
                <span class="x-lead-name"><b>{{ r.a }}</b><small>{{ r.count }} payments · {{ pesoShort(r.paidAmount) }} paid</small></span>
                <span class="x-lead-bar"><i :style="{ width: (leaders[0].earned ? (r.earned / leaders[0].earned) * 100 : 0) + '%' }" /></span>
                <b class="x-orange">{{ pesoShort(r.earned) }}</b>
              </li>
            </ol>
          </div>
        </div>

        <div class="x-ov-3">
          <div class="ws-card">
            <div class="ws-card-header" style="margin-bottom:6px">
              <div><p class="ws-card-eyebrow">Payment log</p><h3 class="ws-card-title">Latest payments</h3></div>
              <NuxtLink to="/admin?tab=payments" class="ws-link-btn">All →</NuxtLink>
            </div>
            <NuxtLink v-for="p in recentPays" :key="p.id" :to="`/admin?tab=payments&focus=${p.id}`" class="x-mini-row">
              <span><b>{{ p.id }}</b> <span class="x-tag" :class="p.type.toLowerCase()">{{ p.type }}</span><small>{{ p.clientName }} · {{ p.agent }}</small></span>
              <span class="x-mini-side"><b>{{ pesoShort(p.amount) }}</b><span class="x-pill" :class="p.status.toLowerCase()">{{ p.status }}</span></span>
            </NuxtLink>
          </div>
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

          <div class="ws-stat clickable" @click="activeTab = 'client-reqs'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Open client requests</span>
              <span class="ws-stat-icon"><Icon name="list" /></span>
            </div>
            <div class="ws-stat-val">{{ openReqCount }}</div>
            <div class="ws-stat-sub">In queue needing agent assignment</div>
          </div>
        </div>

        <!-- Main Grid -->
        <div class="ws-grid2 ws-grid2-wide">

          <!-- Assignment Authority -->
          <div class="ws-card">
            <div class="ws-card-header">
              <div>
                <p class="ws-card-eyebrow">Assignment Authority</p>
                <h3 class="ws-card-title">Client requests need an owner</h3>
                <p class="ws-card-sub">Assign any request to one of the verified Agents. The shared local record is immediately visible in the Agent route.</p>
              </div>
              <button class="btn btn-orange btn-sm ws-queue-btn" @click="activeTab = 'client-reqs'">Open full request queue →</button>
            </div>

            <div class="ws-req-list">
              <div v-for="r in requests.slice(0, 3)" :key="r.id" class="ws-req-row">
                <div class="ws-req-info">
                  <b>{{ r.id }}</b>
                  <p>{{ r.client }} · {{ r.property }}</p>
                  <small style="color:var(--muted)">Assigned: <b style="color:var(--navy)">{{ r.assignedAgent }}</b></small>
                </div>
                <div class="ws-req-badges">
                  <span :class="['ws-badge', r.statusTag === 'New' ? 'ws-badge-green' : r.statusTag === 'Unassigned' ? 'ws-badge-orange' : 'ws-badge-blue']">
                    {{ r.statusTag }}
                  </span>
                  <span class="ws-badge ws-badge-outline">{{ r.priority }}</span>
                </div>
              </div>
            </div>
          </div>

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

      <!-- ================= TAB: CLIENT REQUESTS ================= -->
      <section v-else-if="activeTab === 'client-reqs'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Inquiry Routing Queue</p>
            <h2 class="ws-section-title">Master Client Requests ({{ filteredRequests.length }})</h2>
            <p class="ws-section-sub">Direct buyer inquiries across all Butuan properties. Assign agents or update progress.</p>
          </div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <input
              v-model="reqSearch"
              class="input"
              placeholder="Search by client or property..."
              style="width:240px;height:36px;border-radius:50px;padding:0 16px"
            />
            <div class="ws-filter-pills">
              <button
                v-for="s in ['All', 'New', 'Unassigned', 'Assigned', 'In Progress', 'Resolved']" :key="s"
                :class="['pill', { 'active-pill': reqStatusFilter === s }]"
                :aria-pressed="reqStatusFilter === s"
                @click="reqStatusFilter = s"
              >
                {{ s }}
              </button>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="refreshingAdmin" @click="refreshAdminTab('client-reqs')">{{ refreshingAdmin ? 'Refreshing…' : 'Refresh' }}</button>
          </div>
        </div>

        <p v-if="!filteredRequests.length" class="x-empty">No client requests match your current filter.</p>
        <div v-else class="ws-cards-stack">
          <div v-for="r in filteredRequests" :key="r.id" class="ws-card ws-req-detail-card">
            <div class="ws-req-top">
              <div>
                <span class="ws-badge ws-badge-navy">{{ r.id }}</span>
                <span :class="['ws-badge', r.statusTag === 'New' ? 'ws-badge-green' : r.statusTag === 'Unassigned' ? 'ws-badge-orange' : r.statusTag === 'Assigned' ? 'ws-badge-blue' : 'ws-badge-outline']" style="margin-left:6px">
                  {{ r.statusTag }}
                </span>
                <span :class="['ws-badge', r.priority === 'Urgent' ? 'ws-badge-orange' : 'ws-badge-outline']" style="margin-left:4px">
                  {{ r.priority }} Priority
                </span>
                <h3 style="font-size:17px;font-weight:700;color:var(--ink);margin-top:8px">{{ r.client }}</h3>
                <p style="font-size:13px;color:var(--muted)">Target Property: <b style="color:var(--navy)">{{ r.property }}</b></p>
              </div>

              <div class="ws-req-contact-info">
                <span><Icon name="phone" /> {{ r.phone }}</span>
                <span><Icon name="mail" /> {{ r.email }}</span>
                <small style="color:var(--muted)">Received: {{ r.date }}</small>
              </div>
            </div>

            <div v-if="r.notes" class="ws-req-notes">
              <b>Message:</b> {{ r.notes }}
            </div>

            <div class="ws-req-actions-bar" style="background:var(--bg);border-radius:12px;padding:12px;margin-top:12px">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <span style="font-weight:700;font-size:12.5px;color:var(--navy)">Assign Agent:</span>
                <select
                  class="select-plain"
                  style="width:220px;height:34px;border-radius:50px;padding:0 14px;background:#fff"
                  :value="r.assignedAgent"
                  @change="assignAgentToRequest(r, ($event.target as HTMLSelectElement).value)"
                >
                  <option value="Unassigned">-- Unassigned --</option>
                  <option v-for="a in agentsList.filter(agent => agent.verified)" :key="a.id" :value="a.name">
                    {{ a.name }} (Verified)
                  </option>
                </select>
              </div>

              <div class="ws-req-btn-group">
                <button
                  v-if="r.statusTag !== 'Resolved'"
                  class="btn btn-navy btn-sm"
                  @click="resolveRequest(r)"
                >
                  Mark resolved
                </button>
                <button
                  class="btn btn-ghost btn-sm"
                  @click="toggleRequestPriority(r)"
                >
                  Toggle priority
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: USERS ================= -->
      <section v-else-if="activeTab === 'users'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Account management</p>
            <h2 class="ws-section-title">Users ({{ manageableUsers.length }})</h2>
            <p class="ws-section-sub">Issue a one-time temporary password when a client or agent needs account recovery.</p>
          </div>
        </div>

        <div v-if="issuedTemporaryPassword" class="alert success" role="status" style="margin-bottom:16px">
          <div style="flex:1">
            <b>Temporary password for {{ issuedTemporaryPassword.name }}</b>
            <p style="margin-top:4px">Shown once. Share it securely; the user can sign in and change it from their profile.</p>
            <code style="display:inline-block;margin-top:8px;padding:8px 10px;background:#fff;border-radius:8px;user-select:all">{{ issuedTemporaryPassword.value }}</code>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" @click="issuedTemporaryPassword = null">Dismiss</button>
        </div>

        <p v-if="auth.usersError" class="err" role="alert">{{ auth.usersError }}</p>
        <p v-else-if="!auth.usersLoaded" class="x-muted" aria-live="polite">Loading user accounts…</p>
        <p v-else-if="!manageableUsers.length" class="x-empty">No client or agent accounts are available.</p>
        <div v-else class="x-rows">
          <div v-for="user in manageableUsers" :key="user.id" class="x-row">
            <div class="x-row-main">
              <b>{{ user.name }}</b>
              <p class="x-muted">{{ user.email }} · {{ user.status || 'Active' }}</p>
            </div>
            <div class="x-row-side">
              <span class="x-pill">{{ user.role }}</span>
              <button
                v-if="pendingPasswordResetId !== user.id"
                type="button"
                class="btn btn-ghost btn-sm"
                :disabled="!!resettingUserId"
                @click="pendingPasswordResetId = user.id; issuedTemporaryPassword = null"
              >
                Reset password
              </button>
              <div v-else style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <span class="x-muted">This signs out the user’s existing sessions.</span>
                <button type="button" class="btn btn-navy btn-sm" :disabled="!!resettingUserId" @click="resetUserPassword(user)">
                  {{ resettingUserId === user.id ? 'Issuing…' : 'Confirm reset' }}
                </button>
                <button type="button" class="btn btn-ghost btn-sm" :disabled="!!resettingUserId" @click="pendingPasswordResetId = ''">Cancel</button>
              </div>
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
              <label>Agent Full Name</label>
              <input v-model="newAgentForm.name" class="input" placeholder="e.g. Maria Clara" required />
            </div>
            <div class="form-row">
              <label>Email Address</label>
              <input v-model="newAgentForm.email" type="email" class="input" placeholder="agent@example.com" required />
            </div>
            <div class="form-row">
              <label>Phone Number</label>
              <input v-model="newAgentForm.phone" class="input" placeholder="+63 917 000 0000" />
            </div>
            <div class="form-row">
              <label>Temporary account password</label>
              <input v-model="newAgentForm.password" type="password" class="input" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required />
            </div>
            <div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px;margin-top:10px">
              <button type="button" class="btn btn-ghost btn-sm" @click="showAddAgentModal = false">Cancel</button>
              <button type="submit" class="btn btn-navy btn-sm">Save Agent</button>
            </div>
          </form>
        </div>

        <p v-if="auth.usersError" class="err" role="alert">{{ auth.usersError }}</p>
        <p v-else-if="!auth.usersLoaded" class="x-muted" aria-live="polite">Loading registered agents…</p>
        <p v-else-if="!agentsList.length" class="x-empty">No agent accounts have been registered yet.</p>
        <div class="ws-grid2">
          <div v-for="a in agentsList" :key="a.id" class="ws-card ws-agent-item-card">
            <div class="ws-agent-header">
              <div class="avatar" style="width:48px;height:48px;font-size:18px">
                <img v-if="a.photoUrl" :src="a.photoUrl" :alt="`Photo of ${a.name}`" style="width:100%;height:100%;object-fit:cover;border-radius:50%" />
                <template v-else>{{ a.name.split(' ').map(n => n[0]).join('') }}</template>
              </div>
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
              <div class="ws-agent-metric"><span>Client Rating</span><b>{{ a.rating }}</b></div>
            </div>

            <div class="ws-agent-contact-box">
              <span><Icon name="mail" /> {{ a.email }}</span>
              <span><Icon name="phone" /> {{ a.phone }}</span>
            </div>

            <div class="ws-agent-actions">
              <button
                class="btn btn-sm"
                :class="a.verified ? 'btn-ghost' : 'btn-navy'"
                @click="activeTab = 'verification'"
              >
                {{ a.verified ? 'View License' : 'Review License' }}
              </button>
              <button class="btn btn-soft btn-sm" @click="activeTab = 'client-reqs'; reqSearch = a.name">
                View Queue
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
            <h2 class="ws-section-title">Listing Review Queue ({{ filteredModeration.length + ownerListingStore.items.length }})</h2>
            <p class="ws-section-sub">Agent listing reviews are live. Owner submissions below exist only in this browser and are not published to the API.</p>
          </div>
          <div class="ws-filter-pills">
            <button
              v-for="f in ['All', 'Awaiting Review']" :key="f"
              :class="['pill', { 'active-pill': modFilter === f }]"
              :aria-pressed="modFilter === f"
              @click="modFilter = f"
            >
              {{ f }}
            </button>
          </div>
        </div>

        <section style="margin-bottom:24px">
          <div class="ws-section-header-row">
            <div>
              <p class="ws-section-eyebrow">Owner applications</p>
              <h3 class="ws-card-title">Property advertising requests ({{ ownerListingStore.items.length }})</h3>
              <p class="ws-section-sub">Browser-local demo data only; these requests are not sent to the API or shared across devices. Approval here does not publish the property.</p>
            </div>
            <p v-if="propertyStore.reviewQueueError" class="err" role="alert">{{ propertyStore.reviewQueueError }}</p>
          </div>
          <div v-if="ownerListingStore.items.length" class="ws-cards-stack">
            <article v-for="submission in ownerListingStore.items" :key="submission.id" class="ws-card ws-mod-card">
              <div class="ws-mod-top">
                <div>
                  <span class="ws-badge ws-badge-navy">{{ submission.id }}</span>
                  <span :class="['ws-badge', submission.status === 'Declined' ? 'ws-badge-outline' : submission.status === 'Approved for agent follow-up' ? 'ws-badge-green' : submission.status === 'Pending review' ? 'ws-badge-orange' : 'ws-badge-blue']" style="margin-left:6px">{{ submission.status }}</span>
                  <h3 style="font-size:18px;font-weight:700;color:var(--ink);margin-top:7px">{{ submission.propertyTitle }}</h3>
                  <p style="color:var(--muted)">{{ submission.listingType }} · {{ submission.propertyType }} · {{ submission.location }}<template v-if="submission.address"> · {{ submission.address }}</template></p>
                  <p style="color:var(--muted)">Owner: <b style="color:var(--navy)">{{ submission.ownerName }}</b> · <a :href="`mailto:${submission.ownerEmail}`">{{ submission.ownerEmail }}</a> · {{ submission.ownerPhone }}</p>
                  <p v-if="submission.assignedAgent" style="color:var(--muted)">Assigned agent: <b style="color:var(--navy)">{{ submission.assignedAgent }}</b></p>
                </div>
                <div class="ws-mod-price">
                  <b style="font-size:18px;color:var(--ink)">{{ peso(submission.askingPrice) }}<template v-if="submission.listingType === 'Rent'"> / mo</template></b>
                  <small style="color:var(--muted)">Submitted {{ fmtDate(submission.submittedAt) }}</small>
                </div>
              </div>
              <div class="ws-offer-details-box">
                <span>{{ formatNumber(submission.bedrooms) }} bed · {{ formatNumber(submission.bathrooms) }} bath · {{ formatNumber(submission.floorArea) }} sqm</span>
                <p>{{ submission.description }}</p>
                <p v-if="submission.adminNote"><b>Admin note:</b> {{ submission.adminNote }}</p>
              </div>
              <div v-if="submission.photos.length" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
                <img v-for="(photo, index) in submission.photos" :key="index" :src="photo" :alt="`${submission.propertyTitle} photo ${index + 1}`" style="width:160px;height:120px;object-fit:cover;border-radius:8px" />
              </div>
              <p v-else class="x-muted" style="margin-top:10px">No property photos attached.</p>
              <div class="ws-form-grid" style="margin-top:12px">
                <div class="form-row">
                  <label :for="`owner-review-note-${submission.id}`">Note to owner (optional)</label>
                  <input :id="`owner-review-note-${submission.id}`" v-model="ownerReviewNotes[submission.id]" class="input" placeholder="Next steps or information needed" />
                </div>
              </div>
              <div v-if="submission.status === 'Approved for agent follow-up'" class="ws-form-grid" style="margin-top:12px">
                <div class="form-row">
                  <label :for="`owner-agent-${submission.id}`">Assign verified agent</label>
                  <select :id="`owner-agent-${submission.id}`" v-model="ownerAgentAssignments[submission.id]" class="input">
                    <option value="">Choose an agent</option>
                    <option v-for="agent in assignableOwnerAgents" :key="agent.id" :value="agent.id">{{ agent.name }}</option>
                  </select>
                </div>
                <p v-if="!assignableOwnerAgents.length" class="x-muted">There are no verified agents available to assign.</p>
              </div>
              <div class="ws-mod-actions" style="margin-top:12px">
                <button class="btn btn-ghost btn-sm" @click="reviewOwnerSubmission(submission.id, 'Contact owner')">Mark contacted</button>
                <button v-if="submission.status !== 'Approved for agent follow-up'" class="btn btn-navy btn-sm" @click="reviewOwnerSubmission(submission.id, 'Approved for agent follow-up')">Approve for agent follow-up</button>
                <button v-if="submission.status === 'Approved for agent follow-up'" class="btn btn-navy btn-sm" :disabled="!ownerAgentAssignments[submission.id]" @click="assignOwnerSubmission(submission.id)">Assign for follow-up</button>
                <button class="btn btn-ghost btn-sm" @click="reviewOwnerSubmission(submission.id, 'Needs more info')">Request more info</button>
                <button class="btn btn-soft btn-sm" @click="reviewOwnerSubmission(submission.id, 'Declined')">Decline</button>
              </div>
            </article>
          </div>
          <p v-else class="x-empty">No owner advertising requests yet.</p>
        </section>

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

            <div class="ws-mod-actions">
              <button
                v-if="l.status !== 'Approved & Published'"
                class="btn btn-navy btn-sm"
                @click="setListingStatus(l, 'Approved & Published')"
              >
                Approve &amp; publish
              </button>
              <button
                v-if="l.status !== 'Needs Revision'"
                class="btn btn-ghost btn-sm"
                @click="setListingStatus(l, 'Needs Revision')"
              >
                Request revision
              </button>
              <button
                v-if="l.status !== 'Rejected'"
                class="btn btn-soft btn-sm"
                @click="setListingStatus(l, 'Rejected')"
              >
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
            <p class="ws-section-sub">Oversight of active viewing tours and submitted purchase contracts across Butuan (Asia/Manila time).</p>
          </div>
          <div class="ws-admin-appt-controls">
            <div class="seg x-filter-seg x-filter-seg-2" role="group" aria-label="Record type">
              <button type="button" :aria-pressed="apptsOffersMode === 'viewings'" @click="apptsOffersMode = 'viewings'">
                Viewings ({{ adminAppts.length }})
              </button>
              <button type="button" :aria-pressed="apptsOffersMode === 'offers'" @click="apptsOffersMode = 'offers'">
                Offers ({{ adminOffers.length }})
              </button>
            </div>
            <div class="seg x-filter-seg x-filter-seg-2" role="group" aria-label="Display mode">
              <button type="button" :aria-pressed="adminScheduleView === 'calendar'" @click="adminScheduleView = 'calendar'">
                Calendar
              </button>
              <button type="button" :aria-pressed="adminScheduleView === 'list'" @click="adminScheduleView = 'list'">
                List
              </button>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="refreshingAdmin" @click="refreshAdminTab('appts-offers')">{{ refreshingAdmin ? 'Refreshing…' : 'Refresh' }}</button>
          </div>
        </div>

        <p v-if="propertyStore.appointmentsError && apptsOffersMode === 'viewings'" class="err" role="alert">{{ propertyStore.appointmentsError }}</p>
        <p v-if="offerStore.error && apptsOffersMode === 'offers'" class="err" role="alert">{{ offerStore.error }}</p>

        <!-- Calendar View (Viewings & Offers) -->
        <div v-if="adminScheduleView === 'calendar'" class="ws-calendar-layout">
          <section class="ws-card ws-appointment-calendar" :aria-label="apptsOffersMode === 'viewings' ? 'Admin viewings calendar' : 'Admin offers calendar'">
            <header class="ws-calendar-header">
              <div>
                <p class="ws-section-eyebrow">Monthly {{ apptsOffersMode === 'viewings' ? 'schedule' : 'submissions' }}</p>
                <h3>{{ adminCalendarMonthLabel }}</h3>
              </div>
              <div class="ws-calendar-navigation">
                <button type="button" class="btn btn-ghost btn-sm" aria-label="Previous month" @click="moveAdminCalendarMonth(-1)">‹</button>
                <button type="button" class="btn btn-ghost btn-sm" @click="showCurrentAdminCalendarMonth">Today</button>
                <button type="button" class="btn btn-ghost btn-sm" aria-label="Next month" @click="moveAdminCalendarMonth(1)">›</button>
              </div>
            </header>
            <div class="ws-calendar-grid" role="group" :aria-label="adminCalendarMonthLabel">
              <div v-for="weekday in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="weekday" class="ws-calendar-weekday">
                {{ weekday }}
              </div>
              <button
                v-for="day in adminCalendarDays"
                :key="day.date"
                type="button"
                class="ws-calendar-day"
                :class="{
                  'is-outside-month': !day.inMonth,
                  'is-today': day.date === todayAdminDate,
                  'is-selected': day.date === selectedAdminDate,
                  'has-appointments': adminDayCount(day.date) > 0
                }"
                :aria-label="`${adminAppointmentDateLabel(day.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${adminDayCount(day.date) ? `, ${adminDayCount(day.date)} ${apptsOffersMode === 'viewings' ? 'viewing' : 'offer'}(s)` : ''}`"
                :aria-pressed="day.date === selectedAdminDate"
                @click="selectedAdminDate = day.date"
              >
                <span class="ws-calendar-day-number">{{ day.day }}</span>
                <span
                  v-if="adminDayCount(day.date) > 0"
                  class="ws-calendar-event-count"
                  :class="{ 'is-offer': apptsOffersMode === 'offers' }"
                >
                  {{ adminDayCount(day.date) }}
                  <span class="ws-calendar-event-word">
                    {{ apptsOffersMode === 'viewings'
                      ? (adminDayCount(day.date) === 1 ? 'viewing' : 'viewings')
                      : (adminDayCount(day.date) === 1 ? 'offer' : 'offers') }}
                  </span>
                </span>
                <span v-else class="ws-calendar-event-empty" aria-hidden="true">&nbsp;</span>
              </button>
            </div>
          </section>

          <section class="ws-calendar-agenda" aria-live="polite">
            <div class="ws-calendar-agenda-heading">
              <p class="ws-section-eyebrow">Selected day</p>
              <h3>{{ adminAppointmentDateLabel(selectedAdminDate, { weekday: 'long', month: 'long', day: 'numeric' }) }}</h3>
              <p v-if="apptsOffersMode === 'viewings'" class="ws-section-sub">
                {{ selectedAdminAppts.length }} viewing{{ selectedAdminAppts.length === 1 ? '' : 's' }}
              </p>
              <p v-else class="ws-section-sub">
                {{ selectedAdminOffers.length }} offer{{ selectedAdminOffers.length === 1 ? '' : 's' }}
              </p>
            </div>

            <template v-if="apptsOffersMode === 'viewings'">
              <div v-if="selectedAdminAppts.length" class="ws-calendar-appointments">
                <article v-for="a in selectedAdminAppts" :key="a.id" class="ws-card ws-calendar-appointment">
                  <div class="ws-calendar-appointment-time">{{ a.time }}</div>
                  <div class="ws-calendar-appointment-details">
                    <div class="ws-calendar-appointment-title">
                      <h4>{{ a.client }}</h4>
                      <span :class="['ws-badge', a.status === 'Confirmed' ? 'ws-badge-green' : a.status === 'Pending' ? 'ws-badge-orange' : 'ws-badge-outline']">{{ a.status }}</span>
                    </div>
                    <p class="ws-calendar-property">{{ a.property }}</p>
                    <p>Agent: <b style="color:var(--navy)">{{ a.agent }}</b> · {{ a.location }}</p>
                    <p v-if="a.phone"><Icon name="phone" /> {{ a.phone }}</p>
                    <div class="ws-appt-card-right">
                      <button v-if="a.status === 'Pending'" class="btn btn-navy btn-sm" @click="updateAdminAppointment(a, 'confirmed')">Confirm</button>
                      <button v-if="a.status !== 'Completed' && a.status !== 'Cancelled'" class="btn btn-ghost btn-sm" @click="updateAdminAppointment(a, 'completed')">Mark completed</button>
                      <button v-if="a.status === 'Pending' || a.status === 'Confirmed'" class="btn btn-soft btn-sm" @click="updateAdminAppointment(a, 'cancelled')">Cancel</button>
                    </div>
                  </div>
                </article>
              </div>
              <p v-else-if="!adminAppts.length" class="x-empty">No viewings are scheduled on the platform yet.</p>
              <p v-else class="ws-calendar-no-events">No viewings on this date. Select another calendar day or switch to List view.</p>
            </template>

            <template v-else>
              <div v-if="selectedAdminOffers.length" class="ws-calendar-appointments">
                <article v-for="o in selectedAdminOffers" :key="o.id" class="ws-card ws-calendar-appointment">
                  <div class="ws-calendar-appointment-time">{{ o.time || 'Offer' }}</div>
                  <div class="ws-calendar-appointment-details">
                    <div class="ws-calendar-appointment-title">
                      <h4>{{ o.buyer }}</h4>
                      <span :class="['ws-badge', o.status === 'Accepted' ? 'ws-badge-green' : o.status === 'Countered' ? 'ws-badge-blue' : o.status === 'Withdrawn' ? 'ws-badge-outline' : 'ws-badge-orange']">{{ o.status }}</span>
                    </div>
                    <p class="ws-calendar-property">{{ o.property }}</p>
                    <p>Agent: <b style="color:var(--navy)">{{ o.agent }}</b></p>
                    <p>Offer: <b style="color:var(--navy)">{{ o.offeredAmount }}</b> · Asking: {{ o.askingPrice }}</p>
                  </div>
                </article>
              </div>
              <p v-else-if="!adminOffers.length" class="x-empty">No purchase or lease offers have been submitted yet.</p>
              <p v-else class="ws-calendar-no-events">No offers submitted on this date. Select another calendar day or switch to List view.</p>
            </template>
          </section>
        </div>

        <!-- List View: Viewings -->
        <div v-else-if="apptsOffersMode === 'viewings'" class="ws-card">
          <h3 class="ws-card-title" style="margin-bottom:14px">Active Platform Tour Schedules</h3>
          <p v-if="!adminAppts.length" class="x-empty">No viewings are scheduled on the platform yet.</p>
          <div v-else class="ws-req-list">
            <div v-for="a in adminAppts" :key="a.id" class="ws-req-row">
              <div class="ws-req-info">
                <b>{{ a.property }}</b>
                <p>Client: {{ a.client }} · Assigned Agent: <b style="color:var(--navy)">{{ a.agent }}</b></p>
                <small style="color:var(--muted)"><Icon name="calendar" /> {{ adminAppointmentDateLabel(a.date) }} at {{ a.time }}</small>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end">
                <span :class="['ws-badge', a.status === 'Confirmed' ? 'ws-badge-green' : a.status === 'Completed' ? 'ws-badge-outline' : 'ws-badge-orange']">{{ a.status }}</span>
                <button v-if="a.status === 'Pending'" class="btn btn-navy btn-sm" @click="updateAdminAppointment(a, 'confirmed')">Confirm</button>
                <button v-if="a.status !== 'Completed' && a.status !== 'Cancelled'" class="btn btn-ghost btn-sm" @click="updateAdminAppointment(a, 'completed')">Mark completed</button>
                <button v-if="a.status === 'Pending' || a.status === 'Confirmed'" class="btn btn-soft btn-sm" @click="updateAdminAppointment(a, 'cancelled')">Cancel</button>
              </div>
            </div>
          </div>
        </div>

        <!-- List View: Offers -->
        <div v-else class="ws-card">
          <h3 class="ws-card-title" style="margin-bottom:14px">Platform Purchase &amp; Lease Offers</h3>
          <p v-if="!adminOffers.length" class="x-empty">No purchase or lease offers have been submitted yet.</p>
          <div v-else class="ws-req-list">
            <div v-for="o in adminOffers" :key="o.id" class="ws-req-row">
              <div class="ws-req-info">
                <b>{{ o.property }}</b>
                <p>Buyer: {{ o.buyer }} · Agent: <b style="color:var(--navy)">{{ o.agent }}</b></p>
                <small style="color:var(--muted)">Asking: {{ o.askingPrice }} · Submitted {{ adminAppointmentDateLabel(o.date) }}</small>
              </div>
              <div style="text-align:right">
                <div style="font-size:16px;font-weight:800;color:var(--navy);font-family:var(--font-head)">{{ o.offeredAmount }}</div>
                <span :class="['ws-badge', o.status === 'Accepted' ? 'ws-badge-green' : o.status === 'Countered' ? 'ws-badge-blue' : o.status === 'Withdrawn' ? 'ws-badge-outline' : 'ws-badge-orange']" style="margin-top:4px">
                  {{ o.status }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: ACTIVITY AUDIT ================= -->
      <PaymentsPanel v-else-if="activeTab === 'payments'" mode="admin" />
      <PaymentsPanel v-else-if="activeTab === 'commission'" mode="admin" summary />
      <SalesAnalytics v-else-if="activeTab === 'analytics'" scope="admin" />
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

        <div class="ws-card">
          <p v-if="activityError" class="err" role="alert">{{ activityError }}</p>
          <p v-else-if="!filteredActivity.length" class="x-empty">No activity records found.</p>
          <div class="ws-activity-list">
            <div v-for="ev in filteredActivity" :key="ev.id" class="ws-activity-row">
              <span :class="['ws-badge', `ws-badge-${ev.badgeColor}`]">{{ ev.category }}</span>
              <div class="ws-activity-content">
                <p>{{ ev.title }}</p>
                <small>{{ ev.time }}</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      </Transition>
    </div>
  </div>
  </div>
</template>
