<script setup lang="ts">
import { canClientCancelReservation } from '~/utils/reservationState'

definePageMeta({ middleware: 'auth' })
useHead({ title: 'My account | BahayHub Butuan' })

const auth = useAuthStore()
const store = usePropertyStore()
const requestStore = useRequestStore()
const messageStore = useMessageStore()
const ui = useUiStore()
const messageAgent = useMessageAgent()
const face = useFace()
const router = useRouter()
await store.load()
const reservationStore = useReservationStore()
await reservationStore.load(auth.accessToken, true)
const offerStore = useOfferStore()
const myOffers = computed(() => offerStore.forClient(auth.user?.id ?? ''))
const myReservations = computed(() => reservationStore.items)
const myInquiries = computed(() => requestStore.items.filter(inquiry => inquiry.clientId === auth.user?.id))
const ownerListingStore = useOwnerListingStore()
const myOwnerSubmissions = computed(() => ownerListingStore.forOwner(auth.user?.id ?? ''))
const showOwnerForm = ref(false)
const ownerFormTouched = ref(false)
const ownerPhotos = ref<File[]>([])
const ownerPhotoPreviews = ref<string[]>([])
const ownerPhotoError = ref('')
const confirmingReservationCancel = ref('')
const cancellingReservation = ref('')
const ownerForm = reactive({
  phone: '',
  propertyTitle: '',
  listingType: 'Sale' as 'Sale' | 'Rent',
  propertyType: 'House and lot',
  location: LOCATIONS[0],
  address: '',
  askingPrice: '',
  bedrooms: '1',
  bathrooms: '1',
  floorArea: '',
  description: ''
})
const ownerFormErrors = computed(() => {
  const errors: Record<string, string> = {}
  if (!isPhone(ownerForm.phone)) errors.phone = 'Enter a valid Philippine mobile number.'
  if (ownerForm.propertyTitle.trim().length < 3) errors.propertyTitle = 'Enter a property title.'
  if (!(Number(ownerForm.askingPrice) > 0)) errors.askingPrice = 'Enter an asking price greater than zero.'
  if (!(Number(ownerForm.floorArea) > 0)) errors.floorArea = 'Enter the floor area in square meters.'
  if (ownerForm.description.trim().length < 20) errors.description = 'Describe the property in at least 20 characters.'
  if (!ownerPhotos.value.length) errors.photos = 'Add at least one property photo.'
  return errors
})
async function setOwnerPhotos(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  ownerPhotoError.value = ''
  ownerPhotos.value = []
  ownerPhotoPreviews.value = []
  if (!files.length) return
  if (files.length > 5) {
    ownerPhotoError.value = 'Choose up to 5 photos.'
  } else if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    ownerPhotoError.value = 'Photos must be JPG, PNG, or WebP images.'
  } else if (files.some(file => file.size > 5 * 1024 * 1024)) {
    ownerPhotoError.value = 'Each photo must be 5 MB or smaller.'
  } else {
    const previews = await Promise.all(files.map(file => toThumb(file, 480)))
    if (previews.some(preview => !preview)) {
      ownerPhotoError.value = 'One or more photos could not be processed. Please choose different image files.'
    } else if (previews.reduce((total, preview) => total + preview.length, 0) > 1_300_000) {
      ownerPhotoError.value = 'The resized photos are too large to save in this browser. Choose fewer or smaller photos.'
    } else {
      ownerPhotos.value = files
      ownerPhotoPreviews.value = previews
    }
  }
  if (ownerPhotoError.value) input.value = ''
}
async function respondToCounter(id: string, status: 'Accepted' | 'Declined') {
  try {
    await offerStore.respond(id, status, auth.accessToken)
    ui.toast(status === 'Accepted' ? 'You accepted the counteroffer.' : 'You declined the counteroffer.', status === 'Accepted' ? 'success' : 'info')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The offer could not be updated.', 'error')
  }
  async function cancelReservation(id: string) {
    if (!auth.accessToken || cancellingReservation.value) return
    cancellingReservation.value = id
    try {
      await reservationStore.cancel(id, auth.accessToken)
      confirmingReservationCancel.value = ''
      ui.toast('Your reservation request was cancelled.', 'success')
    } catch (error) {
      ui.toast(error instanceof Error ? error.message : 'The reservation request could not be cancelled.', 'error')
      await reservationStore.load(auth.accessToken, true)
    } finally {
      cancellingReservation.value = ''
    }
  }
}
function contactInquiryAgent(inquiry: typeof requestStore.items[number]) {
  const target = messageStore.contacts.find(person => person.id === inquiry.assignedAgentId)
  if (!target || target.role !== 'agent') {
    ui.toast('The assigned agent is not available for messaging yet.', 'error')
    return
  }
  void messageAgent({ id: inquiry.propertyId, title: inquiry.property }, { id: target.id, name: target.name, role: 'agent' })
}
function submitOwnerListing() {
  ownerFormTouched.value = true
  if (Object.keys(ownerFormErrors.value).length || ownerPhotoError.value || !auth.user || auth.user.role !== 'client') {
    ui.toast('Please complete the required property details.', 'error')
    return
  }
  ownerListingStore.submit({
    ownerId: auth.user.id,
    ownerName: auth.user.name,
    ownerEmail: auth.user.email,
    ownerPhone: ownerForm.phone.replace(/[\s-]/g, ''),
    propertyTitle: ownerForm.propertyTitle.trim(),
    listingType: ownerForm.listingType,
    propertyType: ownerForm.propertyType,
    location: ownerForm.location,
    address: ownerForm.address.trim(),
    askingPrice: Number(ownerForm.askingPrice),
    bedrooms: Number(ownerForm.bedrooms) || 0,
    bathrooms: Number(ownerForm.bathrooms) || 0,
    floorArea: Number(ownerForm.floorArea),
    description: ownerForm.description.trim(),
    photos: ownerPhotoPreviews.value
  })
  Object.assign(ownerForm, {
    phone: '', propertyTitle: '', listingType: 'Sale', propertyType: 'House and lot',
    location: LOCATIONS[0], address: '', askingPrice: '', bedrooms: '1',
    bathrooms: '1', floorArea: '', description: ''
  })
  ownerFormTouched.value = false
  ownerPhotos.value = []
  ownerPhotoPreviews.value = []
  ownerPhotoError.value = ''
  showOwnerForm.value = false
  ui.toast('Saved in this browser only; this request was not sent to an admin.', 'info')
}

const notes: Record<string, string> = {
  client: 'Save homes, send viewing requests, and track your inquiries from here.',
  agent: 'Manage your listings and respond to client inquiries from your workspace.',
  admin: 'Oversee agents, listings, and client requests from your admin workspace.'
}

watch(() => auth.user, u => {
  if (u?.role === 'agent') router.replace('/agent')
  else if (u?.role === 'admin') router.replace('/admin')
}, { immediate: true })

const fmt = (s: string) => new Date(s).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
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
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap">
            <div>
              <p class="eyebrow">For property owners</p>
              <h2 style="font-size:22px;margin:4px 0 6px">Advertise your property</h2>
              <p style="color:var(--muted)">Prepare a property advertising request. This browser-only demo does not send it to the BahayHub API or an admin.</p>
            </div>
            <button class="btn btn-orange" @click="showOwnerForm = !showOwnerForm">{{ showOwnerForm ? 'Close form' : 'Submit a property' }}</button>
          </div>
          <form v-if="showOwnerForm" novalidate class="ws-form-grid" style="margin-top:20px" @submit.prevent="submitOwnerListing">
            <div class="form-row">
              <label for="owner-phone">Contact mobile number</label>
              <input id="owner-phone" v-model="ownerForm.phone" class="input" type="tel" placeholder="09XXXXXXXXX" autocomplete="tel" :aria-invalid="ownerFormTouched && !!ownerFormErrors.phone" />
              <p v-if="ownerFormTouched && ownerFormErrors.phone" class="err" role="alert">{{ ownerFormErrors.phone }}</p>
            </div>
            <div class="form-row">
              <label for="owner-title">Property title</label>
              <input id="owner-title" v-model="ownerForm.propertyTitle" class="input" placeholder="e.g. 3-bedroom house in Libertad" :aria-invalid="ownerFormTouched && !!ownerFormErrors.propertyTitle" />
              <p v-if="ownerFormTouched && ownerFormErrors.propertyTitle" class="err" role="alert">{{ ownerFormErrors.propertyTitle }}</p>
            </div>
            <div class="form-row">
              <label for="owner-listing-type">Advertise as</label>
              <select id="owner-listing-type" v-model="ownerForm.listingType" class="input"><option>Sale</option><option>Rent</option></select>
            </div>
            <div class="form-row">
              <label for="owner-property-type">Property type</label>
              <select id="owner-property-type" v-model="ownerForm.propertyType" class="input">
                <option>House and lot</option><option>Condominium</option><option>Townhouse</option><option>Land</option><option>Commercial</option><option>Apartment</option>
              </select>
            </div>
            <div class="form-row">
              <label for="owner-location">Area</label>
              <select id="owner-location" v-model="ownerForm.location" class="input"><option v-for="location in LOCATIONS" :key="location">{{ location }}</option></select>
            </div>
            <div class="form-row">
              <label for="owner-address">Street / neighborhood (optional)</label>
              <input id="owner-address" v-model="ownerForm.address" class="input" placeholder="Street or neighborhood" />
            </div>
            <div class="form-row">
              <label for="owner-price">Asking {{ ownerForm.listingType === 'Rent' ? 'monthly rent' : 'price' }} (PHP)</label>
              <FormattedNumberInput id="owner-price" v-model="ownerForm.askingPrice" class="input" placeholder="Amount in PHP (e.g. 5,800,000)" :aria-invalid="ownerFormTouched && !!ownerFormErrors.askingPrice" />
              <p v-if="ownerFormTouched && ownerFormErrors.askingPrice" class="err" role="alert">{{ ownerFormErrors.askingPrice }}</p>
            </div>
            <div class="form-row">
              <label for="owner-floor-area">Floor area (sqm)</label>
              <input id="owner-floor-area" v-model="ownerForm.floorArea" class="input" type="number" min="1" step="0.1" placeholder="e.g. 120" :aria-invalid="ownerFormTouched && !!ownerFormErrors.floorArea" />
              <p v-if="ownerFormTouched && ownerFormErrors.floorArea" class="err" role="alert">{{ ownerFormErrors.floorArea }}</p>
            </div>
            <div class="form-row">
              <label for="owner-bedrooms">Bedrooms</label>
              <input id="owner-bedrooms" v-model="ownerForm.bedrooms" class="input" type="number" min="0" max="30" placeholder="e.g. 3" />
            </div>
            <div class="form-row">
              <label for="owner-bathrooms">Bathrooms</label>
              <input id="owner-bathrooms" v-model="ownerForm.bathrooms" class="input" type="number" min="0" max="30" placeholder="e.g. 2" />
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label for="owner-description">Property details</label>
              <textarea id="owner-description" v-model="ownerForm.description" class="input" rows="4" maxlength="1000" placeholder="Describe the property, its condition, and notable features." :aria-invalid="ownerFormTouched && !!ownerFormErrors.description" />
              <p v-if="ownerFormTouched && ownerFormErrors.description" class="err" role="alert">{{ ownerFormErrors.description }}</p>
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label for="owner-photos">Property photos (1–5)</label>
              <input id="owner-photos" class="input" type="file" accept="image/jpeg,image/png,image/webp" multiple :aria-invalid="ownerFormTouched && (!!ownerFormErrors.photos || !!ownerPhotoError)" @change="setOwnerPhotos" />
              <p class="x-muted" style="font-size:13px">JPG, PNG, or WebP; up to 5 photos, 5 MB each. Photos are resized before being saved in this browser.</p>
              <p v-if="ownerFormTouched && ownerFormErrors.photos" class="err" role="alert">{{ ownerFormErrors.photos }}</p>
              <p v-if="ownerPhotoError" class="err" role="alert">{{ ownerPhotoError }}</p>
              <div v-if="ownerPhotoPreviews.length" style="display:flex;gap:10px;flex-wrap:wrap">
                <img v-for="(photo, index) in ownerPhotoPreviews" :key="index" :src="photo" :alt="`Property photo preview ${index + 1}`" style="width:110px;height:82px;object-fit:cover;border-radius:8px" />
              </div>
            </div>
            <p class="x-muted" style="grid-column:1/-1;font-size:13px">Owner submissions are currently saved only in this browser; the API does not provide an owner-submission endpoint, so these details and photos are not sent to the server or shared across devices. Do not include title numbers or upload identity/ownership documents. An admin should verify your authority before publishing.</p>
            <div style="grid-column:1/-1;display:flex;justify-content:flex-end">
              <button type="submit" class="btn btn-navy">Save local submission →</button>
            </div>
          </form>
          <div v-if="myOwnerSubmissions.length" style="display:grid;gap:10px;margin-top:18px">
            <h3 style="font-size:18px">My property submissions</h3>
            <div v-for="submission in myOwnerSubmissions" :key="submission.id" class="inq">
              <div>
                <b>{{ submission.propertyTitle }}</b>
                <p style="color:var(--muted);font-size:14px">{{ submission.listingType }} · {{ submission.location }} · Submitted {{ fmt(submission.submittedAt) }}<template v-if="submission.assignedAgent"> · Assigned to {{ submission.assignedAgent }}</template></p>
                <p v-if="submission.adminNote" style="margin-top:4px">{{ submission.adminNote }}</p>
              </div>
              <span class="x-pill" :class="submission.status === 'Declined' ? 'refunded' : submission.status === 'Approved for agent follow-up' ? 'paid' : 'pending'">{{ submission.status }}</span>
            </div>
          </div>
        </section>
        <section class="panel">
          <h2 style="font-size:20px;margin-bottom:14px">My offers</h2>
          <div v-if="myOffers.length" style="display:grid;gap:10px">
            <div v-for="offer in myOffers" :key="offer.id" class="inq">
              <div>
                <b>{{ offer.property }}</b>
                <p style="color:var(--muted);font-size:13px">{{ offer.listing === 'rent' ? 'Rental offer' : 'Purchase offer' }} · Agent {{ offer.agent }}</p>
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
                  <button class="btn btn-ghost btn-sm" @click="respondToCounter(offer.id, 'Declined')">Decline</button>
                </div>
              </div>
            </div>
          </div>
          <p v-else style="color:var(--muted)">You have not sent any offers yet. Open an available property and choose “Make an offer”.</p>
        </section>
        <section id="reservations" class="panel" style="scroll-margin-top:90px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px">
            <div>
              <h2 style="font-size:20px">My reservation requests ({{ myReservations.length }})</h2>
              <p class="x-muted" style="margin-top:4px">A request is not a payment or a confirmed hold. The listing changes only if the agent confirms it.</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="reservationStore.loading" @click="reservationStore.load(auth.accessToken, true)">
              <span v-if="reservationStore.loading" class="spinner" />
              <template v-else>Refresh</template>
            </button>
          </div>
          <p v-if="reservationStore.error" class="err" role="alert">{{ reservationStore.error }}</p>
          <p v-else-if="reservationStore.loading && !reservationStore.loaded" class="x-muted" role="status">Loading reservation requests…</p>
          <div v-else-if="myReservations.length" style="display:grid;gap:10px">
            <div v-for="reservation in myReservations" :key="reservation.id" class="inq">
              <div>
                <NuxtLink :to="`/property/${reservation.propertyId}`"><b>{{ reservation.property }}</b></NuxtLink>
                <p style="color:var(--muted);font-size:13px">
                  Requested {{ fmt(reservation.createdAt) }} · {{ reservation.status }}
                  <template v-if="reservation.status === 'pending'"> · Expires {{ fmt(reservation.expiresAt) }}</template>
                </p>
                <p v-if="reservation.note" style="margin-top:4px">{{ reservation.note }}</p>
                <p v-if="confirmingReservationCancel === reservation.id" class="x-muted" role="status" style="margin-top:6px">
                  Cancel this {{ reservation.status === 'confirmed' ? 'confirmed reservation' : 'pending request' }}?
                </p>
              </div>
              <div v-if="canClientCancelReservation(reservation.status)" style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
                <span class="x-pill" :class="reservation.status === 'confirmed' ? 'paid' : 'pending'">{{ reservation.status }}</span>
                <template v-if="confirmingReservationCancel === reservation.id">
                  <div style="display:flex;gap:6px">
                    <button type="button" class="btn btn-ghost btn-sm" :disabled="cancellingReservation === reservation.id" @click="confirmingReservationCancel = ''">Keep it</button>
                    <button type="button" class="btn btn-soft btn-sm" :disabled="cancellingReservation === reservation.id" @click="cancelReservation(reservation.id)">
                      <span v-if="cancellingReservation === reservation.id" class="spinner" />
                      <template v-else>Confirm cancel</template>
                    </button>
                  </div>
                </template>
                <button v-else type="button" class="btn btn-ghost btn-sm" @click="confirmingReservationCancel = reservation.id">
                  Cancel {{ reservation.status === 'confirmed' ? 'reservation' : 'request' }}
                </button>
              </div>
              <span v-else class="x-pill" :class="reservation.status">{{ reservation.status }}</span>
            </div>
          </div>
          <p v-else-if="reservationStore.loaded" style="color:var(--muted)">No reservation requests yet. Open an available property to request one.</p>
        </section>
        <section id="saved" class="panel" style="scroll-margin-top:90px">
          <h2 style="font-size:20px;margin-bottom:14px">Saved homes ({{ store.savedItems.length }})</h2>
          <p v-if="store.favoritesError" class="err" role="alert">{{ store.favoritesError }}</p>
          <div v-else-if="store.savedItems.length" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">
            <PropertyCard v-for="p in store.savedItems" :key="p.id" :item="p" />
          </div>
          <div v-else class="empty" style="box-shadow:none;background:var(--bg)">
            <Icon name="heart" /><p>You have no saved homes yet.</p>
            <NuxtLink to="/browse" class="btn btn-navy">Browse properties</NuxtLink>
          </div>
        </section>
        <section id="inquiries" class="panel" style="scroll-margin-top:90px">
          <h2 style="font-size:20px;margin-bottom:14px">Viewing requests ({{ myInquiries.length }})</h2>
          <p v-if="requestStore.error" class="err" role="alert">{{ requestStore.error }}</p>
          <div v-else-if="myInquiries.length">
            <div v-for="i in myInquiries" :key="i.id" class="inq">
              <div>
                <b>{{ i.property }}</b>
                <p style="color:var(--muted);font-size:13px">Submitted {{ i.date }} · {{ i.status }}<template v-if="i.assignedAgentId"> · Agent {{ i.assignedAgent }}</template></p>
                <p v-if="i.notes" style="margin-top:4px">{{ i.notes }}</p>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                <button v-if="i.assignedAgentId" class="btn btn-ghost btn-sm" @click="contactInquiryAgent(i)"><Icon name="mail" /> Message agent</button>
              </div>
            </div>
          </div>
          <p v-else style="color:var(--muted)">No viewing requests yet. Open a property and tap “Request a viewing”.</p>
        </section>
      </div>
    </div>
  </div>
</template>
