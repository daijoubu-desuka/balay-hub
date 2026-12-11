<script setup lang="ts">
import type { Property } from '~/stores/properties'

const props = defineProps<{ property: Property }>()
const emit = defineEmits<{ close: [] }>()
const auth = useAuthStore()
const offers = useOfferStore()
const ui = useUiStore()
const idChecks = useIdCheckStore()
const form = reactive({
  amount: String(props.property.price),
  terms: '',
  depositNote: ''
})
const isRent = computed(() => props.property.listing === 'rent')
const termsLabel = computed(() => isRent.value ? 'Rental terms (optional)' : 'Offer terms (optional)')
const saving = ref(false)
const errors = computed(() => {
  const result: Record<string, string> = {}
  if (!(Number(form.amount) > 0)) result.amount = 'Enter an offer amount greater than zero.'
  if (form.terms.length > 500) result.terms = 'Keep terms under 500 characters.'
  if (form.depositNote.length > 120) result.depositNote = 'Keep the deposit note under 120 characters.'
  return result
})
const touched = ref(false)

async function submit() {
  touched.value = true
  const client = auth.user
  if (Object.keys(errors.value).length || !client || client.role !== 'client') return
  if (!idChecks.isVerified(client.id)) {
    ui.toast('Your valid ID must be verified before sending an offer.', 'error')
    emit('close')
    return
  }
  if (!auth.accessToken) { ui.toast('Your session has expired. Please log in again.', 'error'); return }
  saving.value = true
  try {
    await offers.submit(props.property.id, {
      offeredAmount: Number(form.amount),
      terms: form.terms.trim() || undefined,
      depositNote: form.depositNote.trim() || undefined
    }, auth.accessToken)
    ui.toast('Your offer was sent to the agent.', 'success')
    emit('close')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The offer could not be sent.', 'error')
  } finally {
    saving.value = false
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
              <input id="offer-amount" v-model="form.amount" class="input" type="number" min="1" step="1" :aria-invalid="touched && !!errors.amount" />
              <p v-if="touched && errors.amount" class="err" role="alert">{{ errors.amount }}</p>
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label for="offer-terms">{{ termsLabel }}</label>
              <textarea id="offer-terms" v-model="form.terms" class="input" rows="3" maxlength="500" placeholder="Add conditions or a message for the agent." />
              <p v-if="touched && errors.terms" class="err" role="alert">{{ errors.terms }}</p>
            </div>
            <div class="form-row" style="grid-column:1/-1">
              <label for="offer-deposit">Deposit note (optional)</label>
              <input id="offer-deposit" v-model="form.depositNote" class="input" maxlength="120" placeholder="Describe any proposed deposit arrangement." />
              <p v-if="touched && errors.depositNote" class="err" role="alert">{{ errors.depositNote }}</p>
            </div>
          </div>
          <div class="x-preview" aria-live="polite">
            <span>{{ isRent ? 'Proposed monthly rent' : 'Your offer' }}</span>
            <b>{{ peso(Number(form.amount) || 0) }}</b>
          </div>
          <p class="x-muted" style="margin-top:10px;font-size:12px">The API records the proposed amount and terms. It does not process deposits, payments, lease periods, or move-in dates. Do not send money through this form.</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px">
            <button type="button" class="btn btn-ghost" @click="emit('close')">Cancel</button>
            <button type="submit" class="btn btn-orange" :disabled="saving">{{ saving ? 'Sending…' : 'Send offer →' }}</button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
