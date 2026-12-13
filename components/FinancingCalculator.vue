<script setup lang="ts">
import {
  calculateFinancing,
  FINANCING_ASSUMPTIONS,
  isValidFinancingInput,
  MONTHLY_PAYMENT_CAP
} from '~/utils/financing'
import type { Property } from '~/stores/properties'

const props = defineProps<{ property?: Property }>()
const finance = useFinancingStore()
const auth = useAuthStore()
const requestStore = useRequestStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

const consent = ref(false)
const sending = ref(false)
const submitted = ref(false)
const saved = computed(() => {
  const estimate = finance.savedEstimate
  return !!estimate
    && (estimate.property?.id ?? null) === (props.property?.id ?? null)
    && (estimate.property?.price ?? null) === (props.property?.price ?? null)
    && Object.keys(finance.inputs).every(key =>
      estimate.inputs[key as keyof typeof finance.inputs] === finance.inputs[key as keyof typeof finance.inputs]
    )
})

const valid = computed(() => isValidFinancingInput(finance.inputs))
const baseCalculation = computed(() => valid.value ? calculateFinancing(finance.inputs) : null)
const targetPrice = computed(() => props.property?.price ?? baseCalculation.value?.estimatedMaximumPrice ?? 0)
const result = computed(() => valid.value
  ? calculateFinancing(finance.inputs, targetPrice.value)
  : null)
const assumptions = computed(() => FINANCING_ASSUMPTIONS[finance.inputs.financingType])
const formatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0
})
const money = (value: number) => formatter.format(value)
const percent = (value: number) => `${(value * 100).toFixed(1)}%`

watch(() => props.property?.id, () => {
  consent.value = false
  submitted.value = false
})

function saveEstimate() {
  if (!valid.value) return
  finance.saveEstimate(props.property
    ? { id: props.property.id, title: props.property.title, price: props.property.price }
    : undefined)
}

async function submitEstimate() {
  if (sending.value || !props.property || !result.value) return
  if (!auth.user || !auth.accessToken || auth.user.role !== 'client') {
    ui.toast('Sign in with a client account to send this estimate to the agent.', 'error')
    await router.push({ path: '/login', query: { role: 'client', redirect: route.fullPath } })
    return
  }
  if (!consent.value) {
    ui.toast('Confirm that you want to share your financial estimate with this agent.', 'error')
    return
  }

  const calculation = result.value
  const input = finance.inputs
  const message = [
    `Financing estimate for ${props.property.title}.`,
    `Monthly gross income: ${money(input.monthlyGrossIncome)}; existing monthly obligations: ${money(input.monthlyObligations)}; available down payment: ${money(input.downPayment)}.`,
    `Financing type: ${assumptions.value.label}; illustrative annual rate: ${percent(calculation.annualRate)}; term: ${input.termYears} years.`,
    `Estimated monthly amortization: ${money(calculation.monthlyAmortization ?? 0)}; total monthly obligations: ${money(calculation.totalMonthlyObligations ?? 0)}; estimated debt-to-income ratio: ${percent(calculation.debtToIncomeRatio ?? 0)}.`,
    'These figures are informational estimates and are not a loan approval or offer.'
  ].join('\n')
  if (message.length > 2000) {
    ui.toast('The estimate is too long to send as an inquiry. Please review the entered amounts.', 'error')
    return
  }

  sending.value = true
  try {
    await requestStore.submit(props.property.id, message, auth.accessToken)
    submitted.value = true
    ui.toast('Your estimate was sent securely as a property inquiry.', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The estimate could not be sent. Please try again.', 'error')
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <section class="panel finance-panel" aria-labelledby="finance-heading">
    <div class="finance-heading">
      <div>
        <p class="eyebrow">Affordability estimate</p>
        <h2 id="finance-heading">Plan a home within your budget</h2>
        <p>Enter monthly figures to see an illustrative estimate. Your numbers stay in this page unless you choose to send them to this property’s agent.</p>
      </div>
    </div>

    <div class="finance-fields">
      <div class="form-row">
        <label for="finance-income">Monthly gross income (₱)</label>
        <FormattedNumberInput id="finance-income" :model-value="finance.inputs.monthlyGrossIncome" class="input" placeholder="e.g. 60,000" autocomplete="off" @update:model-value="finance.inputs.monthlyGrossIncome = Number($event) || 0" />
      </div>
      <div class="form-row">
        <label for="finance-obligations">Current monthly obligations (₱)</label>
        <FormattedNumberInput id="finance-obligations" :model-value="finance.inputs.monthlyObligations" class="input" placeholder="e.g. 5,000" autocomplete="off" @update:model-value="finance.inputs.monthlyObligations = Number($event) || 0" />
      </div>
      <div class="form-row">
        <label for="finance-downpayment">Available down payment (₱)</label>
        <FormattedNumberInput id="finance-downpayment" :model-value="finance.inputs.downPayment" class="input" placeholder="e.g. 300,000" autocomplete="off" @update:model-value="finance.inputs.downPayment = Number($event) || 0" />
      </div>
      <div class="form-row">
        <label for="finance-term">Preferred loan term</label>
        <select id="finance-term" v-model.number="finance.inputs.termYears" class="input">
          <option v-for="years in [5, 10, 15, 20, 25, 30]" :key="years" :value="years">{{ years }} years</option>
        </select>
      </div>
      <div class="form-row finance-type">
        <label for="finance-type">Financing type</label>
        <select id="finance-type" v-model="finance.inputs.financingType" class="input">
          <option value="pagibig">Pag-IBIG</option>
          <option value="bank">Bank</option>
          <option value="in-house">In-house</option>
        </select>
      </div>
    </div>

    <p v-if="finance.inputs.monthlyGrossIncome < 0 || finance.inputs.monthlyObligations < 0 || finance.inputs.downPayment < 0" class="err" role="alert">
      Enter a positive income and non-negative obligations and down payment.
    </p>
    <div v-if="valid && baseCalculation && result" class="finance-results" aria-live="polite">
      <div class="finance-metrics">
        <div><small>Estimated maximum property price</small><b>{{ money(baseCalculation.estimatedMaximumPrice) }}</b></div>
        <div><small>{{ property ? 'Estimated monthly amortization' : 'Estimated payment at maximum price' }}</small><b>{{ money(result.monthlyAmortization ?? 0) }}</b></div>
        <div><small>Total monthly obligations</small><b>{{ money(result.totalMonthlyObligations ?? 0) }}</b></div>
        <div><small>Loan-to-income ratio (monthly DTI)</small><b>{{ percent(result.debtToIncomeRatio ?? 0) }}</b></div>
      </div>
      <p v-if="property" class="finance-affordability" :class="result.affordable ? 'is-affordable' : 'is-over-budget'">
        {{ result.affordable ? 'This property is within the estimated monthly budget.' : 'This property is above the estimated monthly budget.' }}
      </p>
      <details class="finance-details">
        <summary>Show assumptions and calculations</summary>
        <ul>
          <li>Illustrative annual interest rate for {{ assumptions.label }}: <b>{{ percent(result.annualRate) }}</b>, fixed for this estimate only.</li>
          <li>Payment cap assumption: <b>{{ percent(MONTHLY_PAYMENT_CAP) }}</b> of gross monthly income ({{ money(result.paymentCap) }}).</li>
          <li>Estimated amount available for housing: {{ money(result.paymentCap) }} payment cap − {{ money(finance.inputs.monthlyObligations) }} existing obligations = <b>{{ money(baseCalculation.availableMonthlyPayment) }}/month</b>.</li>
          <li>Loan amount at the estimate ceiling: {{ money(baseCalculation.estimatedMaximumPrice) }} maximum price − {{ money(finance.inputs.downPayment) }} down payment = <b>{{ money(baseCalculation.estimatedMaximumLoan) }}</b>.</li>
          <li>Monthly amortization formula: principal × monthly rate ÷ (1 − (1 + monthly rate)<sup>−number of monthly payments</sup>), using {{ finance.inputs.termYears * 12 }} payments.</li>
          <li>Loan-to-income ratio (monthly DTI): (existing monthly obligations + estimated amortization) ÷ gross monthly income.</li>
          <li v-if="property">Property calculation uses {{ money(property.price) }} price − {{ money(finance.inputs.downPayment) }} down payment = {{ money(Math.max(0, property.price - finance.inputs.downPayment)) }} financed principal.</li>
        </ul>
        <p>Taxes, insurance, closing costs, HOA dues, rate changes, lender-specific limits, and other costs are not included. Assumed rates are illustrative and are not current lender quotes.</p>
      </details>

      <div class="finance-actions">
        <button type="button" class="btn btn-ghost" :disabled="!valid" @click="saveEstimate">{{ saved ? 'Estimate saved for this session' : 'Save estimate for this session' }}</button>
        <label v-if="property" class="finance-consent">
          <input v-model="consent" type="checkbox" :disabled="submitted" />
          <span>I agree to share my income, obligations, down payment, and estimate with this property’s agent.</span>
        </label>
        <button v-if="property" type="button" class="btn btn-navy" :disabled="sending || submitted" @click="submitEstimate">
          <span v-if="sending" class="spinner" />
          <template v-else>{{ submitted ? 'Estimate sent' : 'Send estimate to agent' }}</template>
        </button>
      </div>
      <p v-if="submitted" class="finance-confirmation" role="status">Your estimate was stored as a property inquiry. The listing agent will receive an inquiry notification.</p>
    </div>
    <p v-else class="finance-empty">Enter your monthly gross income to calculate an estimate.</p>

    <p class="finance-disclaimer" role="note">Informational estimate only. BahayHub does not perform credit checks, provide legally binding financial advice, or guarantee loan approval. Confirm rates, eligibility, and final terms directly with the lender.</p>
  </section>
</template>
