<script setup lang="ts">
import { apiRequest } from '~/utils/api'

const props = defineProps<{ propertyId: string }>()
const auth = useAuthStore()
const store = usePropertyStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

interface AppointmentSlot {
  scheduledAt: string
  time: string
  available: boolean
}

function manilaDateOffset(days: number) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const year = Number(parts.find(part => part.type === 'year')?.value)
  const month = Number(parts.find(part => part.type === 'month')?.value)
  const day = Number(parts.find(part => part.type === 'day')?.value)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return date.toISOString().slice(0, 10)
}

const today = manilaDateOffset(0)
const maxDate = manilaDateOffset(60)
const selectedDate = ref(manilaDateOffset(1))
const selectedSlot = ref('')
const slots = ref<AppointmentSlot[]>([])
const notes = ref('')
const loadingSlots = ref(false)
const booking = ref(false)
const slotsError = ref('')
const bookingError = ref('')
let slotRequestId = 0

async function loadSlots() {
  const requestId = ++slotRequestId
  loadingSlots.value = false
  selectedSlot.value = ''
  slots.value = []
  slotsError.value = ''

  if (!auth.accessToken || auth.user?.role !== 'client' || !selectedDate.value) return

  loadingSlots.value = true
  try {
    const result = await apiRequest<AppointmentSlot[]>(
      `/properties/${encodeURIComponent(props.propertyId)}/appointment-slots?date=${encodeURIComponent(selectedDate.value)}`,
      { token: auth.accessToken }
    )
    if (requestId === slotRequestId) slots.value = result
  } catch (error) {
    if (requestId === slotRequestId) {
      slotsError.value = error instanceof Error ? error.message : 'Available viewing times could not be loaded.'
    }
  } finally {
    if (requestId === slotRequestId) loadingSlots.value = false
  }
}

watch(
  [selectedDate, () => auth.accessToken, () => auth.user?.role],
  () => {
    bookingError.value = ''
    if (import.meta.client) void loadSlots()
  }
)
onMounted(() => { void loadSlots() })

async function bookViewing() {
  const token = auth.accessToken
  if (!token || auth.user?.role !== 'client') {
    ui.toast('Sign in with a client account to book a viewing.', 'error')
    router.push({ path: '/login', query: { role: 'client', redirect: route.fullPath } })
    return
  }

  if (booking.value || !selectedSlot.value || !slots.value.some(slot => slot.scheduledAt === selectedSlot.value && slot.available)) return

  booking.value = true
  bookingError.value = ''
  try {
    await store.createAppointment(props.propertyId, selectedSlot.value, notes.value, token)
    ui.toast('Your viewing request was sent.', 'success')
    notes.value = ''
    await loadSlots()
  } catch (error) {
    bookingError.value = error instanceof Error ? error.message : 'The viewing could not be booked.'
    await loadSlots()
  } finally {
    booking.value = false
  }
}
</script>

<template>
  <section class="appointment-booking" aria-labelledby="appointment-booking-title">
    <h3 id="appointment-booking-title">Book a viewing</h3>
    <p class="fine">Choose an available 30-minute time. Times are shown in Philippine time.</p>

    <template v-if="auth.user?.role === 'client' && auth.accessToken">
      <div class="form-row">
        <label :for="`viewing-date-${propertyId}`">Viewing date</label>
        <input
          :id="`viewing-date-${propertyId}`"
          v-model="selectedDate"
          type="date"
          class="input"
          :min="today"
          :max="maxDate"
          :disabled="loadingSlots || booking"
        />
      </div>
      <div class="form-row">
        <label :for="`viewing-time-${propertyId}`">Available time</label>
        <select
          :id="`viewing-time-${propertyId}`"
          v-model="selectedSlot"
          class="input"
          :disabled="loadingSlots || booking || !slots.length"
        >
          <option value="">{{ loadingSlots ? 'Loading available times…' : 'Select a time' }}</option>
          <option
            v-for="slot in slots"
            :key="slot.scheduledAt"
            :value="slot.scheduledAt"
            :disabled="!slot.available"
          >
            {{ slot.time }}{{ slot.available ? '' : ' — unavailable' }}
          </option>
        </select>
      </div>
      <p v-if="slotsError" class="err" role="alert">{{ slotsError }}</p>
      <p v-else-if="!loadingSlots && !slots.length" class="fine">No viewing times are available for this date. Try another day.</p>
      <div class="form-row">
        <label :for="`viewing-notes-${propertyId}`">Notes <span style="font-weight:400;color:var(--muted)">(optional)</span></label>
        <textarea
          :id="`viewing-notes-${propertyId}`"
          v-model="notes"
          class="input"
          rows="2"
          maxlength="1000"
          placeholder="Anything the agent should know?"
          :disabled="booking"
        />
      </div>
      <p v-if="bookingError" class="err" role="alert">{{ bookingError }}</p>
      <button
        type="button"
        class="btn btn-navy"
        style="width:100%;justify-content:center"
        :disabled="booking || loadingSlots || !selectedSlot"
        @click="bookViewing"
      >
        <span v-if="booking" class="spinner" />
        <template v-else>Book this time <Icon name="arrow" /></template>
      </button>
    </template>

    <template v-else>
      <p class="fine">Sign in with a client account to see available times and book a viewing.</p>
      <NuxtLink :to="{ path: '/login', query: { role: 'client', redirect: route.fullPath } }" class="btn btn-navy">
        Sign in to book
      </NuxtLink>
    </template>
  </section>
</template>

<style scoped>
.appointment-booking {
  border-top: 1px solid var(--line);
  margin-top: 20px;
  padding-top: 18px;
}

.appointment-booking h3 {
  font-size: 17px;
  margin-bottom: 6px;
}

.appointment-booking .fine {
  margin: 0 0 12px;
}
</style>
