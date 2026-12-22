<script setup lang="ts">
import type { Role } from '~/stores/auth'
import type { ClientRequest, RequestStatus } from '~/stores/requests'
import type { ClientOffer } from '~/stores/offers'
import type { Property, PropertyImageRecord } from '~/stores/properties'
import type { WorkspaceTab } from '~/utils/workspace-navigation'
import { ApiError } from '~/utils/api'
import { calendarDateKey, calendarDays } from '~/utils/appointmentCalendar'
import { validatePropertyImageFile } from '~/utils/propertyImageValidation'

definePageMeta({ middleware: 'auth', ssr: false })
useHead({ title: 'Agent Workspace | BahayHub Butuan' })

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()
const pay = usePaymentStore()
const creds = useCredentialStore()
const msgStore = useMessageStore()
const requestStore = useRequestStore()
const offerStore = useOfferStore()
const agentDirectory = useAgentDirectoryStore()
await agentDirectory.load()

// Guard agent workspace
watch(() => auth.user, u => {
  if (u && u.role !== 'agent') router.replace('/account')
  if (!u) router.replace('/login?role=agent')
}, { immediate: true })

const baseTabs: WorkspaceTab[] = [
  { id: 'overview',     label: 'Overview' },
  { id: 'requests',     label: 'Assigned requests' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'deals',        label: 'My deals' },
  { id: 'commission',   label: 'My commission' },
  { id: 'analytics',    label: 'Analytics' },
  { id: 'verification', label: 'Verification' },
  { id: 'messages',     label: 'Messages' },
  { id: 'listings',     label: 'Listings' },
  { id: 'offers',       label: 'Offers' },
  { id: 'profile',      label: 'Profile' },
]
const isPendingAgent = computed(() => auth.user?.status === 'pending')
const pendingDeals = computed(() => pay.items.filter(p => p.agent === auth.user?.name && p.status === 'Pending').length)
const unreadMsgs = computed(() => msgStore.unread(auth.user))
const tabs = computed(() => (isPendingAgent.value ? baseTabs.filter(t => t.id === 'verification') : baseTabs).map(t => t.id === 'requests'
  ? { ...t, badge: requestStore.forAgent(auth.user?.id ?? '').filter(r => r.status === 'New').length }
  : t.id === 'deals' ? { ...t, badge: pendingDeals.value } : t.id === 'messages' ? { ...t, badge: unreadMsgs.value } : t))
const statFor = ref<{ l: AgentListing; kind: 'views' | 'inquiries' } | null>(null)
const activeTab = ref(isPendingAgent.value
  ? 'verification'
  : baseTabs.some(t => t.id === route.query.tab) ? String(route.query.tab) : 'overview')
watch(isPendingAgent, pending => {
  if (pending) activeTab.value = 'verification'
}, { immediate: true })
// notification links (/agent?tab=...) switch tabs even when this page is already open
watch(() => route.query.tab, t => {
  if (!tabs.value.some(x => x.id === t)) return
  if (activeTab.value === t) return
  activeTab.value = String(t)
  if (!route.query.focus) window.scrollTo({ top: 0, behavior: 'smooth' }) // a focused row scrolls itself into view
})
const refreshing = ref(false)
async function refreshTabData(tab = activeTab.value) {
  if (!auth.accessToken || refreshing.value) return
  refreshing.value = true
  try {
    if (tab === 'requests') await requestStore.load(auth.accessToken, true)
    else if (tab === 'appointments') await propertyStore.loadAppointments(auth.accessToken)
    else if (tab === 'offers') await offerStore.load(auth.accessToken, true)
    else if (tab === 'verification') await creds.loadMine(auth.accessToken)
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'Could not refresh data.', 'error')
  } finally {
    refreshing.value = false
  }
}
// clicking a tab writes it to the URL, so a notification that links to any tab is always a real navigation
watch(activeTab, t => {
  ui.workspaceActiveTab = t
  if (route.query.tab !== t) router.replace({ query: { tab: t } })
  if (import.meta.client && ['requests', 'appointments', 'offers', 'verification'].includes(t)) {
    void refreshTabData(t)
  }
}, { immediate: true })
watch(tabs, value => { ui.workspaceTabs = value }, { immediate: true })

const HERO: Record<string, [string, string]> = {
  deals: ['Track your sales and rentals', 'Record every deal and follow its commission from Pending to Paid.'],
  commission: ['Track your sales and rentals', 'Commission is 10% of paid sales and rent deals.'],
  analytics: ['Sales analytics', 'Your paid sales and closed deals, week by week and month by month.'],
  verification: ['Get PRC verified', 'Submit your PRC license so an admin can verify you and unlock listings.'],
  profile: ['Your profile', 'Your photo and details as clients and admins see them.'],
  messages: ['Messages', 'Talk with clients and admins. Conversations stay in this browser.']
}
const heroTitle = computed(() => HERO[activeTab.value]?.[0] ?? `${greeting}, ${firstName.value}.`)
const heroSub = computed(() => isPendingAgent.value
  ? 'Your agent account is awaiting admin approval. Check your license application status here.'
  : HERO[activeTab.value]?.[1] ?? 'Manage assigned client inquiries, property listings, viewing schedules, and client offers in one place.')
const verified = computed(() => !!auth.user && creds.isVerified(auth.user.id))
// ---- Overview summary
const myPays = computed(() => pay.items.filter(p => p.agent === auth.user?.name))
const myMoney = computed(() => totals(myPays.value))
const mySold = computed(() => paidSales(myPays.value))
const overviewKpis = computed(() => [
  { l: 'Commission earned', v: myMoney.value.earned, s: 'From deals marked Paid', i: 'cash', o: true, to: '/agent?tab=commission' },
  { l: 'Commission pending', v: myMoney.value.pendingCommission, s: `${pendingDeals.value} deal${pendingDeals.value === 1 ? '' : 's'} waiting for admin approval`, i: 'clock', to: '/agent?tab=deals' },
  { l: 'Paid sales', v: mySold.value.reduce((n, p) => n + p.amount, 0), s: `${mySold.value.length} closed sale${mySold.value.length === 1 ? '' : 's'}`, i: 'building', to: '/agent?tab=analytics' },
  { l: 'Deals recorded', v: myPays.value.length, s: `${myPays.value.filter(p => p.type === 'Sale').length} sale · ${myPays.value.filter(p => p.type === 'Rent').length} rent`, i: 'list', n: true, to: '/agent?tab=deals' }
])
const recentDeals = computed(() => [...myPays.value].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 4))
const myCred = computed(() => (auth.user ? creds.of(auth.user.id) : undefined))
const publicAgentProfile = computed(() => agentDirectory.items.find(agent => String(agent.id) === auth.user?.id))
const attention = computed(() => [
  { label: 'New client requests', count: requests.value.filter(r => r.status === 'New').length, to: '/agent?tab=requests', icon: 'list', urgent: true },
  { label: 'Unread messages', count: unreadMsgs.value, to: '/agent?tab=messages', icon: 'chat', urgent: true },
  { label: 'Viewings to confirm', count: appointments.value.filter(a => a.status === 'Pending').length, to: '/agent?tab=appointments', icon: 'calendar' },
  { label: 'Offers to answer', count: offers.value.filter(o => o.status === 'Pending').length, to: '/agent?tab=offers', icon: 'cash' },
  { label: 'Deals pending approval', count: pendingDeals.value, to: '/agent?tab=deals', icon: 'clock' },
  { label: verified.value ? 'License verified' : 'License not verified yet', count: verified.value ? 0 : 1, to: '/agent?tab=verification', icon: 'shield', urgent: true }
])

const lockMsg = 'Get PRC verified first. Open the Verification tab to submit your license.'

const hour = new Date().getHours()
const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
const firstName = computed(() => auth.user?.name.split(' ')[0] ?? 'Agent')

// --- Reactive State for Agent Features ---

// 1. Assigned Requests
const requests = computed(() => requestStore.forAgent(auth.user?.id ?? ''))

const reqFilter = ref<'All' | 'New' | 'Contacted' | 'Tour Scheduled' | 'Resolved'>('All')
const filteredRequests = computed(() => {
  if (reqFilter.value === 'All') return requests.value
  return requests.value.filter(r => r.status === reqFilter.value)
})

async function updateRequestStatus(req: ClientRequest, newStatus: RequestStatus) {
  try {
    await requestStore.updateStatus(req.id, newStatus, auth.accessToken)
    ui.toast(`${req.id} status updated to "${newStatus}"`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The request could not be updated.', 'error')
  }
}

// 2. Appointments
interface AppointmentItem {
  id: string
  date: string
  time: string
  scheduledAt: number
  client: string
  phone: string
  property: string
  location: string
  status: 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled'
  type: string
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

const appointmentMonths = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const appointmentDateParts = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return { day: date.getDate(), month: appointmentMonths[date.getMonth()] ?? '' }
}
const appointmentDateLabel = (value: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', options).format(new Date(year, month - 1, day))
}

const propertyStore = usePropertyStore()
const appointments = computed<AppointmentItem[]>(() => propertyStore.appointments.map(appointment => {
  const scheduledAt = new Date(appointment.scheduledAt)
  return {
    id: String(appointment.id),
    date: manilaDateKey(scheduledAt),
    time: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(scheduledAt),
    scheduledAt: scheduledAt.getTime(),
    client: appointment.clientName,
    phone: appointment.clientPhone,
    property: appointment.title,
    location: appointment.location,
    status: appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1) as AppointmentItem['status'],
    type: 'In-person viewing'
  }
}))

const upcomingAppointments = computed(() => appointments.value
  .filter(a => a.date >= manilaDateKey(new Date()) && a.status !== 'Completed' && a.status !== 'Cancelled')
  .sort((a, b) => a.date.localeCompare(b.date)))

const initialManilaDate = manilaDateKey(new Date()).split('-').map(Number)
const calendarMonth = ref(new Date(initialManilaDate[0], initialManilaDate[1] - 1, 1))
const selectedAppointmentDate = ref(manilaDateKey(new Date()))
const calendarDaysInView = computed(() => calendarDays(calendarMonth.value.getFullYear(), calendarMonth.value.getMonth()))
const calendarMonthLabel = computed(() => new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric'
}).format(calendarMonth.value))
const appointmentsByDate = computed(() => {
  const grouped = new Map<string, AppointmentItem[]>()
  for (const appointment of appointments.value) {
    const dayAppointments = grouped.get(appointment.date) || []
    dayAppointments.push(appointment)
    grouped.set(appointment.date, dayAppointments)
  }
  for (const dayAppointments of grouped.values()) {
    dayAppointments.sort((a, b) => a.scheduledAt - b.scheduledAt)
  }
  return grouped
})
const selectedDateAppointments = computed(() => appointmentsByDate.value.get(selectedAppointmentDate.value) || [])
const todayAppointmentDate = computed(() => manilaDateKey(new Date()))

function moveCalendarMonth(amount: number) {
  const nextMonth = new Date(calendarMonth.value.getFullYear(), calendarMonth.value.getMonth() + amount, 1)
  calendarMonth.value = nextMonth
  selectedAppointmentDate.value = calendarDateKey(nextMonth)
}

function showCurrentCalendarMonth() {
  const today = manilaDateKey(new Date()).split('-').map(Number)
  calendarMonth.value = new Date(today[0], today[1] - 1, 1)
  selectedAppointmentDate.value = manilaDateKey(new Date())
}

async function updateApptStatus(item: AppointmentItem, newStatus: AppointmentItem['status']) {
  const status = newStatus.toLowerCase() as 'confirmed' | 'completed' | 'cancelled'
  try {
    await propertyStore.updateAppointment(Number(item.id), status, auth.accessToken)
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
  status: 'Active' | 'Under Review' | 'Needs Revision' | 'Rejected' | 'Draft'
  availability: Property['status']
  listingType: Property['listing']
  views: number
  inquiries: number
  badge: string
  moderationNote: string
}

const myListings = computed<AgentListing[]>(() => propertyStore.myListings.map(property => ({
  id: property.id,
  title: property.title,
  location: property.address?.locality || property.location,
  price: `${pesoC(property.price)}${property.listing === 'rent' ? ' / mo' : ''}`,
  type: propertyStore.propertyTypes.find(type => type.key === property.type)?.name || property.type,
  beds: property.beds,
  baths: property.baths,
  sqm: property.sqm,
  status: property.moderationStatus === 'published'
    ? 'Active'
    : property.moderationStatus === 'awaiting_review'
      ? 'Under Review'
      : property.moderationStatus === 'needs_revision'
        ? 'Needs Revision'
        : property.moderationStatus === 'rejected'
          ? 'Rejected'
        : 'Draft',
  availability: property.status,
  listingType: property.listing,
  views: property.views || 0,
  inquiries: property.inquiries || 0,
  badge: property.badge || (property.moderationStatus === 'draft' ? 'Draft' : ''),
  moderationNote: property.moderationNote || ''
})))

const showAddListingModal = ref(false)
const editingListingId = ref('')
const listingSaving = ref(false)
const listingsLoading = ref(false)
const listingFormError = ref('')
const listingCatalogError = ref('')
const listingFieldErrors = reactive<Record<string, string>>({})
const selectedListingPhotos = ref<File[]>([])
const listingPhotosError = ref('')
const photoInput = ref<HTMLInputElement | null>(null)
const imageCaptionDrafts = reactive<Record<number, string>>({})
const imageDeleteConfirmId = ref<number | null>(null)
const confirmingUnpublishId = ref('')
const listingStatusErrors = reactive<Record<string, string>>({})
const updatingListingStatus = ref('')
const unpublishingListingId = ref('')
const editingListing = computed(() => propertyStore.myListings.find(property => property.id === editingListingId.value))
const newListing = reactive({
  title: '',
  description: '',
  street: '',
  barangay: '',
  location: 'Libertad',
  city: 'Butuan City',
  province: 'Agusan del Norte',
  price: '',
  reservationFee: '',
  listingType: 'sale' as 'sale' | 'rent',
  typeId: 0,
  beds: 0,
  baths: 0,
  sqm: '',
  lotSqm: '',
  hoa: '',
  tagline: '',
  badge: '',
  isNewDevelopment: false,
  developmentId: 0,
  turnoverStage: 'resale' as 'pre_selling' | 'ready_for_occupancy' | 'resale',
  amenityIds: [] as number[]
})

onMounted(async () => {
  if (!auth.accessToken || auth.user?.role !== 'agent') return
  listingsLoading.value = true
  try {
    await Promise.all([
      propertyStore.loadMine(auth.accessToken),
      propertyStore.loadPropertyTypes(auth.accessToken),
      propertyStore.loadAmenities(auth.accessToken),
      propertyStore.loadDevelopments(auth.accessToken)
    ])
  } catch (error) {
    listingCatalogError.value = error instanceof Error ? error.message : 'Listing options could not be loaded.'
  } finally {
    listingsLoading.value = false
  }
})

async function reloadAgentListings() {
  if (!auth.accessToken) return
  listingsLoading.value = true
  try {
    await propertyStore.loadMine(auth.accessToken)
  } finally {
    listingsLoading.value = false
  }
}

function clearListingForm() {
  Object.assign(newListing, {
    title: '', description: '', street: '', barangay: '', location: 'Libertad',
    city: 'Butuan City', province: 'Agusan del Norte', price: '', reservationFee: '',
    listingType: 'sale', typeId: 0, beds: 0, baths: 0, sqm: '', lotSqm: '',
    hoa: '', tagline: '', badge: '', isNewDevelopment: false, developmentId: 0,
    turnoverStage: 'resale', amenityIds: []
  })
  editingListingId.value = ''
  selectedListingPhotos.value = []
  listingPhotosError.value = ''
  listingFormError.value = ''
  for (const key of Object.keys(listingFieldErrors)) delete listingFieldErrors[key]
  for (const key of Object.keys(imageCaptionDrafts)) delete imageCaptionDrafts[Number(key)]
  if (photoInput.value) photoInput.value.value = ''
  imageDeleteConfirmId.value = null
}

function openCreateListing() {
  clearListingForm()
  showAddListingModal.value = true
}

function openEditListing(id: string) {
  const property = propertyStore.myListings.find(item => item.id === id)
  if (!property) {
    ui.toast('This listing could not be found. Refresh your listings and try again.', 'error')
    return
  }
  clearListingForm()
  editingListingId.value = property.id
  Object.assign(newListing, {
    title: property.title,
    description: property.description,
    street: property.address?.street || '',
    barangay: property.address?.barangay || '',
    location: property.location,
    city: property.address?.city || 'Butuan City',
    province: property.address?.province || 'Agusan del Norte',
    price: String(property.price),
    reservationFee: property.reservationFee ? String(property.reservationFee) : '',
    listingType: property.listing,
    typeId: property.typeId || 0,
    beds: property.beds,
    baths: property.baths,
    sqm: property.sqm ? String(property.sqm) : '',
    lotSqm: property.lot ? String(property.lot) : '',
    hoa: property.hoa ? String(property.hoa) : '',
    tagline: property.tag,
    badge: property.badge,
    isNewDevelopment: property.development,
    developmentId: property.developmentId || 0,
    turnoverStage: property.turnoverStage || 'resale',
    amenityIds: [...(property.amenityIds || [])]
  })
  for (const image of property.imageRecords || []) {
    imageCaptionDrafts[image.id] = image.caption || ''
  }
  showAddListingModal.value = true
}

function validateListingForm() {
  for (const key of Object.keys(listingFieldErrors)) delete listingFieldErrors[key]
  const price = Number(newListing.price)
  const reservationFee = newListing.reservationFee === '' ? null : Number(newListing.reservationFee)
  if (newListing.title.trim().length < 5) listingFieldErrors.title = 'Enter a title with at least 5 characters.'
  if (newListing.title.trim().length > 150) listingFieldErrors.title = 'Keep the title under 150 characters.'
  if (!newListing.description.trim()) listingFieldErrors.description = 'Enter a property description.'
  if (newListing.description.trim().length > 5000) listingFieldErrors.description = 'Keep the description under 5,000 characters.'
  if (newListing.street.trim().length < 3) listingFieldErrors.street = 'Enter a street address with at least 3 characters.'
  if (!newListing.barangay.trim()) listingFieldErrors.barangay = 'Enter a barangay in Butuan City.'
  if (newListing.city.trim() !== 'Butuan City') listingFieldErrors.city = 'City must be Butuan City.'
  if (newListing.province.trim() !== 'Agusan del Norte') listingFieldErrors.province = 'Province must be Agusan del Norte.'
  if (!(Number.isFinite(price) && price > 0 && price <= 999999999999.99)) listingFieldErrors.price = 'Enter a valid price greater than zero.'
  if (!newListing.typeId) listingFieldErrors.typeId = 'Select a property type.'
  if (reservationFee !== null && (!(reservationFee > 0) || reservationFee > price || reservationFee > 999999999999.99)) {
    listingFieldErrors.reservationFee = 'Enter a reservation fee greater than zero and no higher than the property price.'
  }
  if (newListing.isNewDevelopment && !newListing.developmentId) {
    listingFieldErrors.developmentId = 'Select a development project.'
  }
  if (newListing.sqm && !(Number(newListing.sqm) > 0)) listingFieldErrors.sqm = 'Floor area must be greater than zero.'
  if (newListing.lotSqm && !(Number(newListing.lotSqm) > 0)) listingFieldErrors.lotSqm = 'Lot area must be greater than zero.'
  if (newListing.hoa && !(Number(newListing.hoa) >= 0)) listingFieldErrors.hoa = 'HOA dues cannot be negative.'
  if (!Number.isInteger(Number(newListing.beds)) || Number(newListing.beds) < 0 || Number(newListing.beds) > 50) {
    listingFieldErrors.beds = 'Bedrooms must be a whole number from 0 to 50.'
  }
  if (!(Number(newListing.baths) >= 0 && Number(newListing.baths) <= 50)) {
    listingFieldErrors.baths = 'Bathrooms must be from 0 to 50.'
  }
  return Object.keys(listingFieldErrors).length === 0
}

function applyListingApiError(error: unknown) {
  if (error instanceof ApiError && error.details.length) {
    for (const detail of error.details) {
      const field = detail.field.split('.').pop() || detail.field
      listingFieldErrors[field] = detail.message
    }
    listingFormError.value = error.details.map(detail => detail.message).join(' ')
    return
  }
  listingFormError.value = error instanceof Error ? error.message : 'The listing could not be saved.'
}

async function setListingPhotos(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  listingPhotosError.value = ''
  selectedListingPhotos.value = []
  const existingCount = editingListing.value?.imageRecords?.length || 0
  if (existingCount + files.length > 15) {
    listingPhotosError.value = 'A listing can have at most 15 photos.'
    input.value = ''
    return
  }
  try {
    for (const file of files) {
      const error = await validatePropertyImageFile(file)
      if (error) {
        listingPhotosError.value = `${file.name}: ${error}`
        input.value = ''
        return
      }
    }
    selectedListingPhotos.value = files
  } catch (error) {
    listingPhotosError.value = error instanceof Error ? error.message : 'The selected image could not be checked.'
    input.value = ''
  }
}

async function uploadSelectedPhotos(propertyId: string) {
  for (const file of [...selectedListingPhotos.value]) {
    const listing = propertyStore.myListings.find(item => item.id === propertyId)
    const images = listing?.imageRecords || []
    await propertyStore.uploadListingImage(
      propertyId,
      file,
      '',
      images.reduce((max, image) => Math.max(max, image.sortOrder), -1) + 1,
      !images.some(image => image.isPrimary),
      auth.accessToken
    )
    selectedListingPhotos.value = selectedListingPhotos.value.filter(selected => selected !== file)
  }
  if (photoInput.value) photoInput.value.value = ''
}

async function saveListing() {
  if (!verified.value) { ui.toast(lockMsg, 'error'); return }
  if (!validateListingForm()) {
    listingFormError.value = 'Please correct the highlighted listing fields.'
    return
  }
  if (listingPhotosError.value) return
  listingSaving.value = true
  listingFormError.value = ''
  try {
    const payload = {
      title: newListing.title.trim(),
      description: newListing.description.trim(),
      price: Number(newListing.price),
      listingType: newListing.listingType,
      typeId: newListing.typeId,
      bedrooms: Number(newListing.beds) || 0,
      bathrooms: Number(newListing.baths) || 0,
      floorAreaSqm: Number(newListing.sqm) > 0 ? Number(newListing.sqm) : null,
      lotAreaSqm: Number(newListing.lotSqm) > 0 ? Number(newListing.lotSqm) : null,
      reservationFee: newListing.reservationFee ? Number(newListing.reservationFee) : null,
      isNewDevelopment: newListing.isNewDevelopment,
      developmentId: newListing.isNewDevelopment ? newListing.developmentId : null,
      turnoverStage: newListing.turnoverStage,
      hoaDuesPerSqm: newListing.hoa ? Number(newListing.hoa) : null,
      tagline: newListing.tagline.trim(),
      badge: newListing.badge.trim(),
      address: {
        street: newListing.street.trim(),
        barangay: newListing.barangay.trim(),
        city: newListing.city.trim(),
        province: newListing.province.trim(),
        locality: newListing.location.trim() || newListing.barangay.trim()
      }
    }
    let listingId = editingListingId.value
    const creating = !listingId
    if (creating) {
      const created = await propertyStore.createListing({ ...payload, saveAsDraft: true }, auth.accessToken)
      listingId = created.id
      editingListingId.value = listingId
    } else {
      await propertyStore.updateListing(listingId, payload, auth.accessToken)
    }
    await propertyStore.updateListingAmenities(listingId, [...newListing.amenityIds], auth.accessToken)
    await uploadSelectedPhotos(listingId)
    ui.toast(creating ? `Listing draft "${newListing.title}" saved to the server.` : 'Listing changes saved.', 'success')
    showAddListingModal.value = false
    clearListingForm()
  } catch (error) {
    applyListingApiError(error)
    ui.toast(listingFormError.value, 'error')
  } finally {
    listingSaving.value = false
  }
}

async function submitListing(item: AgentListing) {
  if (!verified.value) { ui.toast(lockMsg, 'error'); return }
  try {
    await propertyStore.submitListing(item.id, auth.accessToken)
    ui.toast('Listing submitted for admin review.', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The listing could not be submitted for review.', 'error')
  }
}

async function updateAvailability(item: AgentListing, event: Event) {
  const status = (event.target as HTMLSelectElement).value as Property['status']
  updatingListingStatus.value = item.id
  listingStatusErrors[item.id] = ''
  try {
    await propertyStore.updateListingStatus(item.id, status, auth.accessToken)
    ui.toast(`Listing status changed to ${status}.`, 'success')
  } catch (error) {
    listingStatusErrors[item.id] = error instanceof Error ? error.message : 'The listing status could not be changed.'
  } finally {
    updatingListingStatus.value = ''
  }
}

async function unpublishListing(id: string) {
  if (unpublishingListingId.value) return
  unpublishingListingId.value = id
  try {
    await propertyStore.unpublishListing(id, auth.accessToken)
    confirmingUnpublishId.value = ''
    ui.toast('Listing unpublished and removed from public pages.', 'success')
  } catch (error) {
    listingStatusErrors[id] = error instanceof Error ? error.message : 'The listing could not be unpublished.'
  } finally {
    unpublishingListingId.value = ''
  }
}

async function saveImageCaption(propertyId: string, image: PropertyImageRecord) {
  try {
    await propertyStore.updateListingImage(propertyId, image.id, { caption: imageCaptionDrafts[image.id]?.trim() || '' }, auth.accessToken)
    ui.toast('Photo caption saved.', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The photo caption could not be saved.', 'error')
  }
}

async function setPrimaryImage(propertyId: string, image: PropertyImageRecord) {
  try {
    await propertyStore.updateListingImage(propertyId, image.id, { isPrimary: true }, auth.accessToken)
    ui.toast('Primary photo updated.', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The primary photo could not be changed.', 'error')
  }
}

async function moveListingImage(propertyId: string, image: PropertyImageRecord, direction: -1 | 1) {
  const listing = propertyStore.myListings.find(item => item.id === propertyId)
  const records = [...(listing?.imageRecords || [])].sort((a, b) => a.sortOrder - b.sortOrder)
  const index = records.findIndex(item => item.id === image.id)
  const targetIndex = index + direction
  if (index < 0 || targetIndex < 0 || targetIndex >= records.length) return
  ;[records[index], records[targetIndex]] = [records[targetIndex], records[index]]
  try {
    for (const [sortOrder, record] of records.entries()) {
      await propertyStore.updateListingImage(propertyId, record.id, { sortOrder }, auth.accessToken)
    }
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The photo order could not be saved.', 'error')
  }
}

async function deleteListingImage(propertyId: string, image: PropertyImageRecord) {
  try {
    await propertyStore.deleteListingImage(propertyId, image.id, auth.accessToken)
    imageDeleteConfirmId.value = null
    const remaining = propertyStore.myListings.find(item => item.id === propertyId)?.imageRecords || []
    if (image.isPrimary && remaining.length) {
      try {
        await propertyStore.updateListingImage(propertyId, remaining[0].id, { isPrimary: true }, auth.accessToken)
      } catch (error) {
        const detail = error instanceof Error ? ` ${error.message}` : ''
        ui.toast(`Photo was deleted, but the new primary photo could not be selected. Choose a primary photo manually.${detail}`, 'error')
        return
      }
    }
    ui.toast('Photo removed from the listing.', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The photo could not be deleted.', 'error')
  }
}

const clientOffers = computed(() => offerStore.forAgent(auth.user?.name ?? ''))
const offers = clientOffers
const counterDraft = reactive<Record<string, string>>({})

async function replyToClientOffer(id: string, status: 'Accepted' | 'Declined') {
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
  try {
    await offerStore.counter(offer.id, amount, auth.accessToken)
    ui.toast(`Counteroffer sent to ${offer.buyer}.`, 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The counteroffer could not be sent.', 'error')
  }
}

// 6. Agent Profile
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
            <span><b>Connected workspace:</b> Listings, inquiries, appointments, deals, and verification are loaded from BahayHub.</span>
          </div>
        </div>
        <div class="ws-hero-card">
          <div class="ws-hero-identity">
            <p class="ws-signed-label">Authorized Real Estate Agent</p>
            <p class="ws-signed-email">{{ auth.user.email }}</p>
            <p class="ws-signed-note">{{ myCred ? `${myCred.licenseType} · ${prcLabel(myCred.prcLicenseNo)}` : 'PRC license not submitted' }}</p>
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
      <ContextDrawer :open="!!statFor" :title="statFor?.l.title ?? ''" :eyebrow="statFor?.kind === 'views' ? 'Listing views' : 'Listing inquiries'" @close="statFor = null">
        <template v-if="statFor">
          <p class="x-bignum">{{ statFor.kind === 'views' ? statFor.l.views : statFor.l.inquiries }}</p>
          <p class="x-muted">{{ statFor.kind === 'views' ? 'People who opened this listing page on BahayHub. A repeat visit from the same browser counts once per day.' : 'Messages and viewing requests sent from this listing.' }}</p>
          <dl class="x-dl" style="margin-top:14px">
            <div><dt>Status</dt><dd>{{ statFor.l.status }}</dd></div>
            <div><dt>Views</dt><dd>{{ statFor.l.views }}</dd></div>
            <div><dt>Inquiries</dt><dd>{{ statFor.l.inquiries }}</dd></div>
            <div><dt>Inquiry rate</dt><dd>{{ statFor.l.views ? Math.round(statFor.l.inquiries / statFor.l.views * 100) : 0 }}% of views</dd></div>
          </dl>
          <div style="display:flex;gap:8px;margin-top:16px">
            <NuxtLink :to="`/property/${statFor.l.id}`" class="btn btn-navy btn-sm" target="_blank">View on site ↗</NuxtLink>
            <button v-if="statFor.kind === 'inquiries'" class="btn btn-ghost btn-sm" @click="statFor = null; activeTab = 'requests'">Open requests</button>
          </div>
        </template>
      </ContextDrawer>
      <Transition name="swap" mode="out-in">

      <!-- ================= TAB: OVERVIEW ================= -->

      <section v-if="activeTab === 'overview'" class="ws-panel-fade x-dashboard">
        <div class="ws-snapshot-header x-dashboard-heading">
          <div>
            <p class="ws-section-eyebrow">Workspace Snapshot</p>
            <h2 class="ws-section-title">Today's Activity</h2>
            <p class="ws-section-sub">Overview of your assigned leads, upcoming property viewings, and pending purchase offers.</p>
          </div>
          <button class="btn btn-navy btn-sm" @click="activeTab = 'profile'">Manage Agent Profile →</button>
        </div>

        <AttentionStrip :items="attention" />

        <p class="x-ov-label">Earnings</p>
        <div class="ws-stats">
          <NuxtLink v-for="(k, i) in overviewKpis" :key="k.l" v-reveal="i" :to="k.to" class="ws-stat clickable">
            <div class="ws-stat-top"><span class="ws-stat-label">{{ k.l }}</span><span class="ws-stat-icon"><Icon :name="k.i" /></span></div>
            <div class="ws-stat-val" :class="{ 'x-orange': k.o }"><CountUp :value="k.v" :fmt="k.n ? String : undefined" /></div>
            <div class="ws-stat-sub">{{ k.s }}</div>
          </NuxtLink>
        </div>

        <div class="x-ov-3">
          <MiniTrend :payments="myPays" to="/agent?tab=analytics" />
          <div class="ws-card">
            <div class="ws-card-header" style="margin-bottom:6px">
              <div><p class="ws-card-eyebrow">My deals</p><h3 class="ws-card-title">Latest deals</h3></div>
              <NuxtLink to="/agent?tab=deals" class="ws-link-btn">All →</NuxtLink>
            </div>
            <NuxtLink v-for="p in recentDeals" :key="p.id" :to="`/agent?tab=deals&focus=${p.id}`" class="x-mini-row">
              <span><b>{{ p.id }}</b> <span class="x-tag" :class="p.type.toLowerCase()">{{ p.type }}</span><small>{{ p.clientName }} · {{ p.propertyTitle }}</small></span>
              <span class="x-mini-side"><b>{{ pesoShort(p.amount) }}</b><span class="x-pill" :class="p.status.toLowerCase()">{{ p.status }}</span></span>
            </NuxtLink>
            <p v-if="!recentDeals.length" class="x-empty" style="padding:14px 0">No deals yet. Record one from My deals.</p>
            <div v-if="myCred" class="ws-coverage-stats" style="margin-top:8px">
              <div class="ws-coverage-row"><span>PRC license</span><b>{{ myCred.status }}</b></div>
              <div class="ws-coverage-row"><span>Expires</span><b>{{ fmtMonth(myCred.expiryDate) }}</b></div>
            </div>
          </div>
          <RecentFeed />
        </div>

        <p class="x-ov-label">Day-to-day</p>
        <div class="ws-stats">
          <div class="ws-stat clickable" @click="activeTab = 'requests'">
            <div class="ws-stat-top">
              <span class="ws-stat-label">Assigned requests</span>
              <span class="ws-stat-icon"><Icon name="list" /></span>
            </div>
            <div class="ws-stat-val">{{ requests.filter(r => r.status !== 'Resolved').length }}</div>
            <div class="ws-stat-sub">{{ requests.filter(r => r.status === 'New').length }} new awaiting your response</div>
          </div>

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
            <div class="ws-stat-sub">{{ myListings.reduce((sum, l) => sum + l.views, 0) }} total views this month</div>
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
            <p class="ws-card-sub">Jump right into managing leads, updating draft properties, or responding to client offers.</p>
            <div class="ws-actions">
              <button class="ws-action-btn" @click="activeTab = 'requests'">
                <Icon name="list" /> Review Client Inquiries ({{ requests.length }})
              </button>
              <button class="ws-action-btn" :disabled="!verified" :title="verified ? '' : lockMsg" @click="showAddListingModal = true; activeTab = 'listings'">
                <Icon name="plus" /> Post New Listing Draft
              </button>
              <button class="ws-action-btn" @click="activeTab = 'messages'">
                <Icon name="chat" /> Open messages
              </button>
              <button class="ws-action-btn" @click="activeTab = 'offers'">
                <Icon name="cash" /> Review Purchase Offers ({{ offers.length }})
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: ASSIGNED REQUESTS ================= -->
      <section v-else-if="activeTab === 'requests'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Lead Management</p>
            <h2 class="ws-section-title">Assigned Client Requests ({{ filteredRequests.length }})</h2>
            <p class="ws-section-sub">Direct client inquiries for your listings forwarded by the BahayHub admin authority.</p>
          </div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <div class="ws-filter-pills ws-agent-request-filters">
              <button
                v-for="f in ['All', 'New', 'Contacted', 'Tour Scheduled', 'Resolved']" :key="f"
                :class="['pill', { 'active-pill': reqFilter === f }]"
                :aria-pressed="reqFilter === f"
                @click="reqFilter = f as any"
              >
                {{ f }}
              </button>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="refreshing" @click="refreshTabData('requests')">{{ refreshing ? 'Refreshing…' : 'Refresh' }}</button>
          </div>
        </div>

        <p v-if="requestStore.error" class="err" role="alert">{{ requestStore.error }}</p>
        <p v-if="!requestStore.error && !filteredRequests.length" class="x-empty">No client requests are currently assigned to you.</p>
        <div v-else class="ws-cards-stack">
          <div v-for="r in filteredRequests" :key="r.id" class="ws-card ws-req-detail-card">
            <div class="ws-req-top">
              <div>
                <span class="ws-badge ws-badge-navy">{{ r.id }}</span>
                <span :class="['ws-badge', r.status === 'New' ? 'ws-badge-orange' : r.status === 'Contacted' ? 'ws-badge-blue' : r.status === 'Tour Scheduled' ? 'ws-badge-green' : 'ws-badge-outline']" style="margin-left:6px">
                  {{ r.status }}
                </span>
                <h3 style="margin-top:8px;font-size:17px;font-family:var(--font-head);color:var(--ink)">{{ r.client }}</h3>
                <p style="font-size:13px;color:var(--muted)">Interested in: <b style="color:var(--navy)">{{ r.property }}</b> ({{ r.price }})</p>
              </div>
              <div class="ws-req-contact-info">
                <span><Icon name="phone" /> {{ r.phone }}</span>
                <span><Icon name="mail" /> {{ r.email }}</span>
                <small style="color:var(--muted)">Received: {{ r.date }}</small>
              </div>
            </div>

            <div class="ws-req-notes">
              <b>Client Note:</b> "{{ r.notes }}"
            </div>

            <div class="ws-req-actions-bar">
              <div class="ws-req-status-select">
                <span>Change Status:</span>
                <button v-if="r.status !== 'Contacted'" class="btn btn-ghost btn-sm" @click="updateRequestStatus(r, 'Contacted')">Mark Contacted</button>
                <button v-if="r.status !== 'Tour Scheduled'" class="btn btn-ghost btn-sm" @click="updateRequestStatus(r, 'Tour Scheduled')">Schedule Tour</button>
                <button v-if="r.status !== 'Resolved'" class="btn btn-ghost btn-sm" @click="updateRequestStatus(r, 'Resolved')">Mark Resolved</button>
              </div>
              <div class="ws-req-btn-group">
                <button class="btn btn-navy btn-sm" @click="activeTab = 'messages'">Open Chat</button>
                <NuxtLink :to="`/property/${r.propertyId}`" class="btn btn-soft btn-sm" target="_blank">View Property ↗</NuxtLink>
              </div>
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
          <p class="ws-section-sub">Calendar dates and times use Asia/Manila time.</p>
        </div>

        <p v-if="propertyStore.appointmentsError" class="err" role="alert">{{ propertyStore.appointmentsError }}</p>
        <div class="ws-calendar-layout">
          <section class="ws-card ws-appointment-calendar" aria-label="Appointments calendar">
            <header class="ws-calendar-header">
              <div>
                <p class="ws-section-eyebrow">Monthly schedule</p>
                <h3>{{ calendarMonthLabel }}</h3>
              </div>
              <div class="ws-calendar-navigation">
                <button type="button" class="btn btn-ghost btn-sm" aria-label="Previous month" @click="moveCalendarMonth(-1)">‹</button>
                <button type="button" class="btn btn-ghost btn-sm" @click="showCurrentCalendarMonth">Today</button>
                <button type="button" class="btn btn-ghost btn-sm" aria-label="Next month" @click="moveCalendarMonth(1)">›</button>
              </div>
            </header>
            <div class="ws-calendar-grid" role="group" :aria-label="calendarMonthLabel">
              <div v-for="weekday in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="weekday" class="ws-calendar-weekday">
                {{ weekday }}
              </div>
              <button
                v-for="day in calendarDaysInView"
                :key="day.date"
                type="button"
                class="ws-calendar-day"
                :class="{
                  'is-outside-month': !day.inMonth,
                  'is-today': day.date === todayAppointmentDate,
                  'is-selected': day.date === selectedAppointmentDate,
                  'has-appointments': appointmentsByDate.has(day.date)
                }"
                :aria-label="`${appointmentDateLabel(day.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${appointmentsByDate.has(day.date) ? `, ${appointmentsByDate.get(day.date)?.length} appointment(s)` : ''}`"
                :aria-pressed="day.date === selectedAppointmentDate"
                @click="selectedAppointmentDate = day.date"
              >
                <span class="ws-calendar-day-number">{{ day.day }}</span>
                <span v-if="appointmentsByDate.has(day.date)" class="ws-calendar-event-count">
                  {{ appointmentsByDate.get(day.date)?.length }} <span class="ws-calendar-event-word">appointment{{ appointmentsByDate.get(day.date)?.length === 1 ? '' : 's' }}</span>
                </span>
                <span v-else class="ws-calendar-event-empty" aria-hidden="true">&nbsp;</span>
              </button>
            </div>
          </section>

          <section class="ws-calendar-agenda" aria-live="polite">
            <div class="ws-calendar-agenda-heading">
              <p class="ws-section-eyebrow">Selected day</p>
              <h3>{{ appointmentDateLabel(selectedAppointmentDate, { weekday: 'long', month: 'long', day: 'numeric' }) }}</h3>
              <p class="ws-section-sub">{{ selectedDateAppointments.length }} appointment{{ selectedDateAppointments.length === 1 ? '' : 's' }}</p>
            </div>
            <div v-if="selectedDateAppointments.length" class="ws-calendar-appointments">
              <article v-for="a in selectedDateAppointments" :key="a.id" class="ws-card ws-calendar-appointment">
                <div class="ws-calendar-appointment-time">{{ a.time }}</div>
                <div class="ws-calendar-appointment-details">
                  <div class="ws-calendar-appointment-title">
                    <h4>{{ a.client }}</h4>
                    <span :class="['ws-badge', a.status === 'Confirmed' ? 'ws-badge-green' : a.status === 'Pending' ? 'ws-badge-orange' : 'ws-badge-outline']">{{ a.status }}</span>
                  </div>
                  <p class="ws-calendar-property">{{ a.property }}</p>
                  <p>{{ a.location }} · {{ a.type }}</p>
                  <p v-if="a.phone"><Icon name="phone" /> {{ a.phone }}</p>
                  <div class="ws-appt-card-right">
                    <button v-if="a.status === 'Pending'" class="btn btn-navy btn-sm" @click="updateApptStatus(a, 'Confirmed')">Confirm</button>
                    <button v-if="a.status !== 'Completed' && a.status !== 'Cancelled'" class="btn btn-ghost btn-sm" @click="updateApptStatus(a, 'Completed')">Mark Done</button>
                    <button v-if="a.status === 'Pending' || a.status === 'Confirmed'" class="btn btn-soft btn-sm" @click="updateApptStatus(a, 'Cancelled')">Cancel</button>
                  </div>
                </div>
              </article>
            </div>
            <p v-else-if="!propertyStore.appointmentsError && !appointments.length" class="x-empty">No appointments are scheduled for your listings yet.</p>
            <p v-else class="ws-calendar-no-events">No appointments on this date. Select another calendar day to view its schedule.</p>
          </section>
        </div>
      </section>

      <PaymentsPanel v-else-if="activeTab === 'deals'" mode="agent" />
      <PaymentsPanel v-else-if="activeTab === 'commission'" mode="agent" summary />
      <SalesAnalytics v-else-if="activeTab === 'analytics'" scope="agent" />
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
          <button class="btn btn-orange btn-sm" :disabled="!verified" :aria-describedby="verified ? undefined : 'lock-note'" @click="openCreateListing">+ Post New Listing Draft</button>
        </div>

        <p v-if="!verified" id="lock-note" class="x-lock" role="note">{{ lockMsg }} <button class="ws-link-btn" @click="activeTab = 'verification'">Go to Verification →</button></p>
        <p v-if="propertyStore.listingsError" class="err" role="alert">
          {{ propertyStore.listingsError }}
          <button type="button" class="ws-link-btn" :disabled="listingsLoading" @click="reloadAgentListings">Retry</button>
        </p>
        <p v-if="listingCatalogError" class="err" role="alert">{{ listingCatalogError }}</p>
        <p v-if="listingsLoading" class="x-muted" role="status">Loading your listings…</p>
        <p v-if="!listingsLoading && !propertyStore.listingsError && !myListings.length" class="x-empty">You do not have any listings yet. Create a draft after your license is verified.</p>
        <!-- Add Listing Modal / Box -->
        <div v-if="showAddListingModal" class="ws-card ws-form-card" style="margin-bottom:20px">
          <div class="ws-card-header">
            <h3>{{ editingListingId ? 'Edit Property Listing' : 'Add Property Listing Draft' }}</h3>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="listingSaving" @click="showAddListingModal = false; clearListingForm()">Close</button>
          </div>
          <form class="ws-form-grid" novalidate @submit.prevent="saveListing">
            <p v-if="listingFormError" class="err" role="alert" style="grid-column:1/-1">{{ listingFormError }}</p>
            <div class="form-row">
              <label for="agent-listing-title">Property title</label>
              <input id="agent-listing-title" v-model="newListing.title" class="input" minlength="5" maxlength="150" placeholder="e.g. Modern Bungalow in Ampayon" :aria-invalid="!!listingFieldErrors.title" />
              <p v-if="listingFieldErrors.title" class="err" role="alert">{{ listingFieldErrors.title }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-street">Street address</label>
              <input id="agent-listing-street" v-model="newListing.street" class="input" minlength="3" maxlength="255" placeholder="House number and street" :aria-invalid="!!listingFieldErrors.street" />
              <p v-if="listingFieldErrors.street" class="err" role="alert">{{ listingFieldErrors.street }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-barangay">Barangay</label>
              <input id="agent-listing-barangay" v-model="newListing.barangay" class="input" maxlength="100" placeholder="e.g. Libertad" :aria-invalid="!!listingFieldErrors.barangay" />
              <p v-if="listingFieldErrors.barangay" class="err" role="alert">{{ listingFieldErrors.barangay }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-city">City</label>
              <input id="agent-listing-city" v-model="newListing.city" class="input" maxlength="100" placeholder="Butuan City" :aria-invalid="!!listingFieldErrors.city" />
              <p v-if="listingFieldErrors.city" class="err" role="alert">{{ listingFieldErrors.city }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-province">Province</label>
              <input id="agent-listing-province" v-model="newListing.province" class="input" maxlength="100" :aria-invalid="!!listingFieldErrors.province" />
              <p v-if="listingFieldErrors.province" class="err" role="alert">{{ listingFieldErrors.province }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-type">Property type</label>
              <select id="agent-listing-type" v-model.number="newListing.typeId" class="input" :aria-invalid="!!listingFieldErrors.typeId">
                <option :value="0" disabled>Select a type</option>
                <option v-for="type in propertyStore.propertyTypes" :key="type.id" :value="type.id">{{ type.name }}</option>
              </select>
              <p v-if="listingFieldErrors.typeId" class="err" role="alert">{{ listingFieldErrors.typeId }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-kind">Sale or rent</label>
              <select id="agent-listing-kind" v-model="newListing.listingType" class="input">
                <option value="sale">For sale</option>
                <option value="rent">For rent</option>
              </select>
            </div>
            <div class="form-row">
              <label for="agent-listing-price">Price (PHP)</label>
              <input id="agent-listing-price" v-model="newListing.price" type="number" step="0.01" class="input" placeholder="e.g. 5800000" :aria-invalid="!!listingFieldErrors.price" />
              <p v-if="listingFieldErrors.price" class="err" role="alert">{{ listingFieldErrors.price }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-location">Location shown on listing</label>
              <input id="agent-listing-location" v-model="newListing.location" class="input" maxlength="100" placeholder="e.g. Libertad" />
            </div>
            <div class="form-row">
              <label for="agent-listing-reservation-fee">Reservation fee (optional, PHP)</label>
              <input id="agent-listing-reservation-fee" v-model="newListing.reservationFee" type="number" min="0" step="0.01" class="input" :aria-invalid="!!listingFieldErrors.reservationFee" />
              <p v-if="listingFieldErrors.reservationFee" class="err" role="alert">{{ listingFieldErrors.reservationFee }}</p>
            </div>
            <div class="form-row">
              <label>Bedrooms / Baths / Floor area / Lot area</label>
              <div class="ws-listing-number-fields">
                <input v-model.number="newListing.beds" type="number" min="0" max="50" class="input" placeholder="Beds" aria-label="Bedrooms" :aria-invalid="!!listingFieldErrors.beds" />
                <input v-model.number="newListing.baths" type="number" min="0" max="50" step="0.1" class="input" placeholder="Baths" aria-label="Bathrooms" :aria-invalid="!!listingFieldErrors.baths" />
                <input v-model="newListing.sqm" type="number" min="1" step="0.01" class="input" placeholder="Floor sqm" />
                <input v-model="newListing.lotSqm" type="number" min="1" step="0.01" class="input" placeholder="Lot sqm" />
              </div>
              <p v-if="listingFieldErrors.beds" class="err" role="alert">{{ listingFieldErrors.beds }}</p>
              <p v-if="listingFieldErrors.baths" class="err" role="alert">{{ listingFieldErrors.baths }}</p>
              <p v-if="listingFieldErrors.sqm" class="err" role="alert">{{ listingFieldErrors.sqm }}</p>
              <p v-if="listingFieldErrors.lotSqm" class="err" role="alert">{{ listingFieldErrors.lotSqm }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-hoa">HOA dues per sqm (optional, PHP)</label>
              <input id="agent-listing-hoa" v-model="newListing.hoa" type="number" min="0" step="0.01" class="input" :aria-invalid="!!listingFieldErrors.hoa" />
              <p v-if="listingFieldErrors.hoa" class="err" role="alert">{{ listingFieldErrors.hoa }}</p>
            </div>
            <div class="form-row">
              <label for="agent-listing-tagline">Listing tagline (optional)</label>
              <input id="agent-listing-tagline" v-model="newListing.tagline" class="input" maxlength="60" placeholder="e.g. Corner unit" />
            </div>
            <div class="form-row">
              <label for="agent-listing-badge">Photo badge (optional)</label>
              <input id="agent-listing-badge" v-model="newListing.badge" class="input" maxlength="60" placeholder="e.g. Furnished" />
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label for="agent-listing-description">Description</label>
              <textarea id="agent-listing-description" v-model="newListing.description" class="input" rows="4" maxlength="5000" placeholder="Describe the property's features, condition, and location." :aria-invalid="!!listingFieldErrors.description" />
              <p v-if="listingFieldErrors.description" class="err" role="alert">{{ listingFieldErrors.description }}</p>
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label>Development</label>
              <label style="display:flex;align-items:center;gap:8px;font-weight:500">
                <input v-model="newListing.isNewDevelopment" type="checkbox" />
                This listing belongs to a new development
              </label>
              <template v-if="newListing.isNewDevelopment">
                <select v-model.number="newListing.developmentId" class="input" :aria-invalid="!!listingFieldErrors.developmentId">
                  <option :value="0" disabled>Select a development</option>
                  <option v-for="development in propertyStore.developments" :key="development.id" :value="development.id">{{ development.name }}</option>
                </select>
                <p v-if="listingFieldErrors.developmentId" class="err" role="alert">{{ listingFieldErrors.developmentId }}</p>
                <select v-model="newListing.turnoverStage" class="input" aria-label="Development turnover stage">
                  <option value="pre_selling">Pre-selling</option>
                  <option value="ready_for_occupancy">Ready for occupancy</option>
                </select>
              </template>
              <select v-else v-model="newListing.turnoverStage" class="input" aria-label="Property stage">
                <option value="resale">Resale</option>
                <option value="pre_selling">Pre-selling</option>
                <option value="ready_for_occupancy">Ready for occupancy</option>
              </select>
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label>Amenities</label>
              <div v-if="propertyStore.amenities.length" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px">
                <label v-for="amenity in propertyStore.amenities" :key="amenity.id" style="display:flex;align-items:center;gap:8px;font-weight:500">
                  <input v-model="newListing.amenityIds" type="checkbox" :value="amenity.id" />
                  {{ amenity.name }}
                </label>
              </div>
              <p v-else class="x-muted">No amenities are available. Refresh the page or contact an administrator.</p>
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label for="agent-listing-photos">Listing photos (up to 15, JPG/PNG/WebP, 5 MB each)</label>
              <input
                id="agent-listing-photos"
                ref="photoInput"
                type="file"
                class="input"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
                :disabled="(editingListing?.imageRecords?.length || 0) + selectedListingPhotos.length >= 15"
                @change="setListingPhotos"
              />
              <p v-if="selectedListingPhotos.length" class="x-muted">{{ selectedListingPhotos.length }} photo(s) selected to upload when saved.</p>
              <p v-if="listingPhotosError" class="err" role="alert">{{ listingPhotosError }}</p>
            </div>
            <div v-if="editingListing" class="form-row" style="grid-column:1/-1">
              <label>Current photos ({{ editingListing.imageRecords?.length || 0 }}/15)</label>
              <div v-if="editingListing.imageRecords?.length" style="display:grid;gap:12px">
                <div v-for="(image, index) in [...editingListing.imageRecords].sort((a, b) => a.sortOrder - b.sortOrder)" :key="image.id" class="ws-listing-image-row">
                  <img :src="image.imageUrl" :alt="image.caption || `Listing photo ${index + 1}`" style="width:120px;height:90px;object-fit:cover;border-radius:7px" />
                  <div style="display:grid;gap:8px;min-width:0">
                    <span v-if="image.isPrimary" class="ws-badge ws-badge-green" style="width:max-content">Primary photo</span>
                    <input v-model="imageCaptionDrafts[image.id]" class="input" maxlength="150" :aria-label="`Caption for photo ${index + 1}`" placeholder="Photo caption" />
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <button type="button" class="btn btn-ghost btn-sm" @click="saveImageCaption(editingListing.id, image)">Save caption</button>
                      <button v-if="!image.isPrimary" type="button" class="btn btn-ghost btn-sm" @click="setPrimaryImage(editingListing.id, image)">Set primary</button>
                      <button type="button" class="btn btn-ghost btn-sm" :disabled="index === 0" @click="moveListingImage(editingListing.id, image, -1)">Move up</button>
                      <button type="button" class="btn btn-ghost btn-sm" :disabled="index === (editingListing.imageRecords?.length || 0) - 1" @click="moveListingImage(editingListing.id, image, 1)">Move down</button>
                      <template v-if="imageDeleteConfirmId === image.id">
                        <button type="button" class="btn btn-soft btn-sm" @click="deleteListingImage(editingListing.id, image)">Confirm delete</button>
                        <button type="button" class="btn btn-ghost btn-sm" @click="imageDeleteConfirmId = null">Keep photo</button>
                      </template>
                      <button v-else type="button" class="btn btn-soft btn-sm" @click="imageDeleteConfirmId = image.id">Delete photo</button>
                    </div>
                  </div>
                </div>
              </div>
              <p v-else class="x-muted">No photos have been uploaded for this listing yet.</p>
            </div>
            <div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px;margin-top:10px">
              <button type="button" class="btn btn-ghost btn-sm" :disabled="listingSaving" @click="showAddListingModal = false; clearListingForm()">Cancel</button>
              <button type="submit" class="btn btn-navy btn-sm" :disabled="listingSaving">
                <span v-if="listingSaving" class="spinner" />
                <template v-else>{{ editingListingId ? 'Save Listing Changes' : 'Save Listing Draft' }}</template>
              </button>
            </div>
          </form>
        </div>

        <div class="ws-grid2">
          <div v-for="l in myListings" :key="l.id" class="ws-card ws-listing-item-card">
            <div class="ws-listing-top">
              <div>
                <span class="media-label" style="position:static;display:inline-block;margin-bottom:6px">{{ l.badge }}</span>
                <span :class="['ws-badge', l.status === 'Active' ? 'ws-badge-green' : l.status === 'Under Review' || l.status === 'Needs Revision' ? 'ws-badge-orange' : 'ws-badge-outline']" style="margin-left:6px">
                  {{ l.status }}
                </span>
                <h3 style="font-size:16px;color:var(--ink);font-weight:700;margin-top:4px">{{ l.title }}</h3>
                <p style="font-size:12.5px;color:var(--muted)"><Icon name="pin" /> {{ l.location }} · {{ l.type }}</p>
                <p v-if="l.moderationNote" class="x-muted" style="margin-top:5px">Admin note: {{ l.moderationNote }}</p>
              </div>
              <div class="ws-listing-price-tag">
                {{ l.price }}
              </div>
            </div>

            <div class="ws-listing-specs">
              <span><Icon name="bed" /> {{ l.beds }} Beds</span>
              <span><Icon name="bath" /> {{ l.baths }} Baths</span>
              <span><Icon name="area" /> {{ l.sqm }} sqm</span>
              <button class="x-chipbtn" @click="statFor = { l, kind: 'views' }"><Icon name="eye" /> {{ l.views }} Views</button>
              <button class="x-chipbtn" @click="statFor = { l, kind: 'inquiries' }"><Icon name="chat" /> {{ l.inquiries }} Inquiries</button>
            </div>

            <div class="ws-listing-actions">
              <button v-if="l.status === 'Draft' || l.status === 'Needs Revision'" class="btn btn-ghost btn-sm" :disabled="!verified" @click="submitListing(l)">
                Submit for review
              </button>
              <span v-else class="x-muted">{{ l.status === 'Active' ? 'Published' : l.status === 'Rejected' ? 'Rejected by admin' : 'Awaiting admin action' }}</span>
              <button class="btn btn-ghost btn-sm" :disabled="!verified" @click="openEditListing(l.id)">Edit listing</button>
              <NuxtLink :to="`/property/${l.id}`" class="btn btn-navy btn-sm" target="_blank">
                View on Site ↗
              </NuxtLink>
              <div class="ws-listing-status-actions">
                <label :for="`listing-status-${l.id}`" class="x-muted">Availability</label>
                <select :id="`listing-status-${l.id}`" class="input" :value="l.availability" :disabled="updatingListingStatus === l.id || !verified" @change="updateAvailability(l, $event)">
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option v-if="l.listingType === 'sale'" value="sold">Sold</option>
                  <option v-else value="rented">Rented</option>
                </select>
                <span v-if="updatingListingStatus === l.id" class="x-muted" role="status">Saving…</span>
              </div>
              <div v-if="listingStatusErrors[l.id]" class="err" role="alert" style="flex-basis:100%">{{ listingStatusErrors[l.id] }}</div>
              <template v-if="confirmingUnpublishId === l.id">
                <span class="x-muted">Unpublish this listing?</span>
                <button class="btn btn-soft btn-sm" :disabled="unpublishingListingId === l.id" @click="unpublishListing(l.id)">
                  <span v-if="unpublishingListingId === l.id" class="spinner" />
                  <template v-else>Confirm unpublish</template>
                </button>
                <button class="btn btn-ghost btn-sm" @click="confirmingUnpublishId = ''">Keep listing</button>
              </template>
              <button v-else class="btn btn-soft btn-sm" :disabled="!verified" @click="confirmingUnpublishId = l.id">Unpublish</button>
            </div>
          </div>
        </div>
      </section>


      <!-- ================= TAB: OFFERS ================= -->
      <section v-else-if="activeTab === 'offers'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Negotiation Pipeline</p>
            <h2 class="ws-section-title">Purchase &amp; Lease Offers ({{ offers.length }})</h2>
            <p class="ws-section-sub">Formal buyer submissions and contracts under negotiation for your Butuan properties.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" :disabled="refreshing" @click="refreshTabData('offers')">{{ refreshing ? 'Refreshing…' : 'Refresh' }}</button>
        </div>

        <p v-if="offerStore.error" class="err" role="alert">{{ offerStore.error }}</p>
        <p v-if="!offerStore.error && !clientOffers.length" class="x-empty">There are no offers on your listings yet.</p>
        <div v-else class="ws-cards-stack">
          <div v-for="o in clientOffers" :key="o.id" class="ws-card ws-offer-card">
            <div class="ws-offer-top">
              <div>
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="ws-badge ws-badge-navy">{{ o.id }}</span>
                  <span :class="['ws-badge', o.status === 'Accepted' ? 'ws-badge-green' : o.status === 'Countered' ? 'ws-badge-blue' : o.status === 'Declined' ? 'ws-badge-outline' : 'ws-badge-orange']">{{ o.status }}</span>
                  <small style="color:var(--muted)">Submitted {{ fmtDate(o.submittedAt) }}</small>
                </div>
                <h3 style="font-size:17px;color:var(--ink);font-weight:700;margin-top:6px">{{ o.property }}</h3>
                <p style="font-size:13px;color:var(--muted)">Buyer: <b style="color:var(--navy)">{{ o.buyer }}</b> · {{ o.buyerPhone }}</p>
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
                <FormattedNumberInput v-model="counterDraft[o.id]" class="input" style="max-width:180px" :placeholder="o.listing === 'rent' ? 'Counter rent / month' : 'Counter price'" :aria-label="`Counteroffer for ${o.property}`" />
                <button class="btn btn-ghost btn-sm" @click="counterClientOffer(o)">Send counteroffer</button>
              </template>
              <button class="btn btn-soft btn-sm" @click="replyToClientOffer(o.id, 'Declined')">Decline</button>
            </div>
          </div>
        </div>
      </section>

      <!-- ================= TAB: PROFILE ================= -->
      <section v-else-if="activeTab === 'profile'" class="ws-panel-fade">
        <div class="ws-section-header-row">
          <div>
            <p class="ws-section-eyebrow">Professional Credentials</p>
            <h2 class="ws-section-title">Agent Profile &amp; Verification</h2>
            <p class="ws-section-sub">Public verification details displayed on property listings and client inquiry confirmations.</p>
          </div>
        </div>
        <ProfileEditor style="margin-bottom:16px" />

        <div class="ws-grid2 ws-grid2-wide">
          <div class="ws-card">
            <h3 class="ws-card-title" style="margin-bottom:16px">License &amp; Contact Details</h3>
            <p v-if="!auth.user" class="err" role="alert">Your agent account could not be loaded.</p>
            <dl v-else class="x-dl">
              <div><dt>Name</dt><dd>{{ auth.user.name }}</dd></div>
              <div><dt>Email</dt><dd>{{ auth.user.email }}</dd></div>
              <div><dt>Phone</dt><dd>{{ auth.user.phone || 'Not provided' }}</dd></div>
              <div><dt>Profile title</dt><dd>{{ auth.user.title || 'Not set' }}</dd></div>
              <div><dt>About</dt><dd>{{ auth.user.about || 'Not set' }}</dd></div>
            </dl>
            <p class="ws-card-sub" style="margin-top:12px">Edit your contact details and profile description in the profile editor above.</p>
          </div>

          <div class="ws-card">
            <h3 class="ws-card-title">Verification Status</h3>
            <div style="margin:16px 0;padding:16px;background:var(--bg);border-radius:14px;display:flex;align-items:flex-start;gap:12px">
              <Icon name="shield" style="font-size:22px;color:var(--orange)" />
              <div>
                <b>{{ myCred?.status || 'Not submitted' }}</b>
                <p v-if="myCred" style="font-size:12.5px;margin-top:2px;color:var(--muted)">{{ myCred.licenseType }} · expires {{ fmtMonth(myCred.expiryDate) }}</p>
                <p v-else style="font-size:12.5px;margin-top:2px;color:var(--muted)">Submit your license details in the Verification tab.</p>
              </div>
            </div>

            <div class="ws-coverage-stats">
              <div class="ws-coverage-row"><span>Active Inquiries</span><b>{{ requests.length }}</b></div>
              <div class="ws-coverage-row"><span>Active Listings</span><b>{{ myListings.length }}</b></div>
              <div class="ws-coverage-row"><span>Paid deals</span><b>{{ myPays.filter(payment => payment.status === 'Paid').length }}</b></div>
              <div class="ws-coverage-row"><span>Client rating</span><b>{{ publicAgentProfile?.reviewCount ? `${publicAgentProfile.rating.toFixed(1)} / 5 (${publicAgentProfile.reviewCount})` : 'Not rated' }}</b></div>
            </div>
          </div>
        </div>
      </section>

      </Transition>
    </div>
  </div>
  </div>
</template>
