<script setup lang="ts">
import type { Property } from '~/stores/properties'

const props = defineProps<{ property: Property }>()
const emit = defineEmits<{ close: [] }>()
const auth = useAuthStore()
const offers = useOfferStore()
const ui = useUiStore()
const idChecks = useIdCheckStore()
const today = new Date().toISOString().slice(0, 10)
const form = reactive({
  amount: String(props.property.price),
  leaseMonths: '12',
  advanceMonths: '1',
  securityMonths: '1',
  moveInDate: today,
  message: ''
})
const isRent = computed(() => props.property.listing === 'rent')
const errors = computed(() => {
  const result: Record<string, string> = {}
  if (!(Number(form.amount) > 0)) result.amount = 'Enter an offer amount greater than zero.'
  if (isRent.value) {
    const months = Number(form.leaseMonths)
    if (!Number.isInteger(months) || months < 1 || months > 120) result.leaseMonths = 'Choose a lease length from 1 to 120 months.'
    for (const [key, label] of [['advanceMonths', 'advance rent'], ['securityMonths', 'security deposit']] as const) {
      const value = Number(form[key])
      if (!Number.isInteger(value) || value < 0 || value > 12) result[key] = `Enter 0 to 12 months for ${label}.`
    }
    if (!form.moveInDate) result.moveInDate = 'Choose a proposed move-in date.'
  }
  if (form.message.length > 500) result.message = 'Keep your note under 500 characters.'
  return result
})
const touched = ref(false)
const sending = ref(false)
const total = computed(() => Number(form.amount) * (isRent.value ? Number(form.leaseMonths) : 1))

async function submit() {
  touched.value = true
  const client = auth.user
  if (Object.keys(errors.value).length || !client || client.role !== 'client') return
  if (!idChecks.isVerified(client.id)) {
    ui.toast('Your valid ID must be verified before sending an offer.', 'error')
    emit('close')
    return
  }
  if (!auth.accessToken || sending.value) return
  sending.value = true
  const terms = [
    form.message.trim(),
    ...(isRent.value ? [`Lease: ${form.leaseMonths} months`, `Proposed move-in: ${form.moveInDate}`] : [])
  ].filter(Boolean).join(' · ')
  const depositNote = isRent.value
    ? `${form.advanceMonths} months advance; ${form.securityMonths} months security deposit`
    : undefined
  try {
    await offers.submit(props.property.id, { offeredAmount: Number(form.amount), terms, depositNote }, auth.accessToken)
    ui.toast('Your offer was sent to the agent.', 'success')
    emit('close')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'Your offer could not be sent.', 'error')
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="x-mask" @click.self="emit('close')">
      <div class="x-modal" style="width:min(560px,100%)" role="dialog" aria-modal="true" aria-labelledby="offer-title">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px">
          <div>
            <p class="ws-card-eyebrow">Offer to {{ property.agent.name }}</p>
            <h2 id="offer-title" style="font-size:21px">{{ isRent ? 'Make a rental offer' : 'Make a purchase offer' }}</h2>
            <p class="x-muted" style="margin-top:4px">{{ property.title }} · Asking {{ peso(property.price) }}{{ isRent ? '/month' : '' }}</p>
          </div>
          <button type="button" class="icon-btn" aria-label="Close offer form" @click="emit('close')"><Icon name="close" /></button>
        </div>
        <form novalidate @submit.prevent="submit">
          <div class="ws-form-grid">
            <div class="form-row">
              <label for="offer-amount">{{ isRent ? 'Proposed monthly rent (PHP)' : 'Your offer price (PHP)' }}</label>
              <input id="offer-amount" v-model="form.amount" class="input" type="number" min="1" step="1" placeholder="Enter amount in PHP (e.g. 5800000)" :aria-invalid="touched && !!errors.amount" />
              <p v-if="touched && errors.amount" class="err" role="alert">{{ errors.amount }}</p>
            </div>
            <template v-if="isRent">
              <div class="form-row">
                <label for="offer-lease">Lease length (months)</label>
                <input id="offer-lease" v-model="form.leaseMonths" class="input" type="number" min="1" max="120" placeholder="e.g. 12" :aria-invalid="touched && !!errors.leaseMonths" />
                <p v-if="touched && errors.leaseMonths" class="err" role="alert">{{ errors.leaseMonths }}</p>
              </div>
              <div class="form-row">
                <label for="offer-advance">Advance rent (months)</label>
                <input id="offer-advance" v-model="form.advanceMonths" class="input" type="number" min="0" max="12" placeholder="e.g. 1" />
                <p v-if="touched && errors.advanceMonths" class="err" role="alert">{{ errors.advanceMonths }}</p>
              </div>
              <div class="form-row">
                <label for="offer-deposit">Security deposit (months)</label>
                <input id="offer-deposit" v-model="form.securityMonths" class="input" type="number" min="0" max="12" placeholder="e.g. 2" />
                <p v-if="touched && errors.securityMonths" class="err" role="alert">{{ errors.securityMonths }}</p>
              </div>
              <div class="form-row">
                <label for="offer-move-in">Proposed move-in date</label>
                <input id="offer-move-in" v-model="form.moveInDate" class="input" type="date" :aria-invalid="touched && !!errors.moveInDate" />
                <p v-if="touched && errors.moveInDate" class="err" role="alert">{{ errors.moveInDate }}</p>
              </div>
            </template>
            <div class="form-row" style="grid-column:1/-1">
              <label for="offer-message">Note or other terms (optional)</label>
              <textarea id="offer-message" v-model="form.message" class="input" rows="3" maxlength="500" placeholder="Add conditions or a message for the agent." />
              <p v-if="touched && errors.message" class="err" role="alert">{{ errors.message }}</p>
            </div>
          </div>
          <div class="x-preview" aria-live="polite">
            <span>{{ isRent ? `${peso(Number(form.amount) || 0)} × ${Number(form.leaseMonths) || 0} months` : 'Your offer' }}</span>
            <b>{{ peso(total || 0) }}{{ isRent ? ' total rent' : '' }}</b>
          </div>
          <p class="x-muted" style="margin-top:10px;font-size:12px">This is a non-binding offer request. Do not send money through this form.</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px">
            <button type="button" class="btn btn-ghost" @click="emit('close')">Cancel</button>
            <button type="submit" class="btn btn-orange" :disabled="sending"><span v-if="sending" class="spinner" /><template v-else>Send offer →</template></button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
