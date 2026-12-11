<script setup lang="ts">
import type { Role } from '~/stores/auth'
import { apiRequest } from '~/utils/api'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Sign up | BahayHub Butuan' })

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const ui = useUiStore()

const form = reactive({ name: '', email: '', password: '', confirm: '', role: (route.query.role === 'agent' ? 'agent' : 'client') as Role, terms: false })
const prc = reactive(newPrcForm())
const buyer = reactive(newBuyerForm())
const touched = reactive<Record<string, boolean>>({})
const showPw = ref(false)
const step = ref(1)
const loading = ref(false)
const serverError = ref('')
const success = ref(false)
const createdName = ref('')
const createdRole = ref<Role>('client')
const verificationUploaded = ref(false)
const verificationError = ref('')

const COPY = {
  client: {
    title: 'Find your next home in Butuan.',
    sub: 'Browsing homes is open to everyone. To keep buyers and agents safe, an account needs a quick identity check.',
    points: ['Create your account in two short steps.', 'Upload a valid government ID so an admin can verify you.', 'Verified buyers can message agents and save homes.']
  },
  agent: {
    title: 'Grow your business on BahayHub.',
    sub: 'Apply as an agent. Once an admin verifies your PRC license, you can post listings and reach buyers and renters in Butuan.',
    points: ['Submit your PRC license and supporting documents.', 'An admin reviews your application.', 'Get a PRC Verified badge and start posting listings.']
  }
}
const isAgent = computed(() => form.role === 'agent')
const copy = computed(() => COPY[isAgent.value ? 'agent' : 'client'])
const steps = computed(() => (isAgent.value ? ['Account', 'License & details', 'Documents'] : ['Account', 'Identity']))
const last = computed(() => step.value === steps.value.length)
watch(() => route.query.role, r => { form.role = r === 'agent' ? 'agent' : 'client' })
watch(() => form.role, r => { step.value = 1; if (route.query.role !== r) router.replace({ query: { ...route.query, role: r } }) })

const score = computed(() => passwordScore(form.password))
const scoreText = computed(() => ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][form.password ? Math.max(1, score.value) : 0] || '')

const accountErrors = computed(() => {
  const e: Record<string, string> = {}
  if (form.name.trim().length < 2) e.name = 'Please enter your full name.'
  if (!isEmail(form.email)) e.email = 'Enter a valid email address.'
  if (form.password.length < 8) e.password = 'Use at least 8 characters.'
  else if (!/\d/.test(form.password) || !/[A-Za-z]/.test(form.password)) e.password = 'Include at least one letter and one number.'
  if (form.confirm !== form.password || !form.confirm) e.confirm = 'Passwords do not match.'
  return e
})
const termsErr = computed(() => (form.terms ? '' : 'You need to accept the terms to continue.'))
// errors that block the current step
const stepErrors = computed<Record<string, string>>(() => {
  if (step.value === 1) return accountErrors.value
  if (isAgent.value) return step.value === 2 ? only(prcErrors(prc), PRC_INFO_KEYS) : { ...only(prcErrors(prc), PRC_INFO_KEYS, false), ...(termsErr.value ? { terms: termsErr.value } : {}) }
  return { ...buyerErrors(buyer), ...(termsErr.value ? { terms: termsErr.value } : {}) }
})

// Redirect already-logged-in users to their destination
watch(() => auth.user, u => {
  if (!u) return
  router.replace(u.role === 'agent' ? '/agent' : u.role === 'admin' ? '/admin' : '/')
}, { immediate: true })

function back() { step.value--; serverError.value = '' }
async function next() {
  touched['s' + step.value] = true
  serverError.value = ''
  if (Object.keys(stepErrors.value).length) { ui.toast('Please fix the highlighted fields.', 'error'); return }
  if (!last.value) { step.value++; return }
  loading.value = true
  const verification = isAgent.value
    ? {
        prcLicenseNo: prc.no,
        licenseType: prc.type,
        expiryDate: prc.expiry,
        yearsExperience: Number(prc.years),
        areasServed: prc.areas.trim(),
        tin: prc.tin.replace(/\D/g, ''),
        licenseConsent: prc.consent,
        ...(prc.type === 'Salesperson' ? { supervisingBroker: prc.broker.trim() } : {})
      }
    : {
        idType: buyer.idType,
        idNumber: buyer.idNumber.replace(/[\s-]/g, ''),
        idConsent: form.terms
      }
  const res = await auth.signup({
    name: form.name,
    email: form.email,
    password: form.password,
    role: form.role,
    phone: isAgent.value ? '' : buyer.phone,
    verification
  })
  loading.value = false
  if (!res.ok) {
    serverError.value = res.error || 'Could not create the account.'; step.value = 1; return
  }

  verificationUploaded.value = false
  verificationError.value = ''
  const login = await auth.login(form.email, form.password, form.role)
  if (login.ok) {
    try {
      const body = new FormData()
      if (isAgent.value) {
        body.set('prcLicenseNo', prc.no)
        body.set('licenseType', prc.type)
        body.set('expiryDate', prc.expiry)
        body.set('yearsExperience', prc.years)
        body.set('areasServed', prc.areas.trim())
        if (prc.type === 'Salesperson') body.set('supervisingBroker', prc.broker.trim())
        body.set('tin', prc.tin.replace(/\D/g, ''))
        body.set('licenseConsent', String(prc.consent))
        body.set('dataConsent', String(form.terms))
        body.set('license', prc.file!)
        body.set('gov_id', prc.docs.govId!)
        body.set('resume', prc.docs.resume!)
        body.set('nbi', prc.docs.nbi!)
        body.set('photo', prc.docs.photo!)
        body.set('ptr', prc.docs.ptr!)
        if (prc.docs.cpd) body.set('cpd', prc.docs.cpd)
        if (prc.docs.org) body.set('org', prc.docs.org)
        await apiRequest('/verification/agent/me', { method: 'PUT', token: auth.accessToken, body })
      } else {
        body.set('phone', buyer.phone.replace(/[\s-]/g, ''))
        body.set('idType', buyer.idType)
        body.set('idNumber', buyer.idNumber.replace(/[\s-]/g, ''))
        body.set('idConsent', String(form.terms))
        body.set('idPhoto', buyer.idPhoto!)
        await apiRequest('/verification/buyer/me', { method: 'PUT', token: auth.accessToken, body })
      }
      verificationUploaded.value = true
    } catch (error) {
      verificationError.value = error instanceof Error ? error.message : 'Your verification documents could not be uploaded.'
    } finally {
      try {
        await auth.logout()
      } catch (error) {
        verificationError.value = [verificationError.value, error instanceof Error ? error.message : 'The temporary session could not be closed.'].filter(Boolean).join(' ')
      }
    }
  } else {
    verificationError.value = login.error || 'Your account was created, but the verification documents were not uploaded.'
  }

  createdName.value = form.name.trim().split(' ')[0]
  createdRole.value = form.role
  success.value = true
}
</script>

<template>
  <div class="wrap auth" :class="{ 'auth-wide': isAgent }">
    <div class="auth-copy">
      <p class="eyebrow">BahayHub · Butuan City</p>
      <Transition name="swap" mode="out-in">
        <div :key="form.role">
          <h1>{{ copy.title }}</h1>
          <p>{{ copy.sub }}</p>
          <ul>
            <li v-for="t in copy.points" :key="t"><span class="tick"><Icon name="check" /></span>{{ t }}</li>
          </ul>
        </div>
      </Transition>
    </div>

    <div class="auth-card-wrap">
      <Transition name="page" mode="out-in">
        <!-- SUCCESS -->
        <div v-if="success" class="auth-card" style="text-align:center;padding:40px 32px">
          <p class="eyebrow" style="color:var(--green,#16a34a)">Account created</p>
          <h2 style="margin-bottom:10px">Welcome, {{ createdName }}!</h2>
          <p style="color:var(--muted);margin-bottom:8px">Your <strong>{{ createdRole }}</strong> account has been created<span v-if="verificationUploaded"> and your documents are <strong>pending review</strong></span>.</p>
          <p v-if="verificationError" class="alert error" role="alert">{{ verificationError }}</p>
          <p v-else-if="!verificationUploaded" class="alert error" role="alert">Your verification documents still need to be submitted after you sign in.</p>
          <p style="color:var(--muted);font-size:14px;margin-bottom:28px">Sign in to continue and check your application status.</p>
          <NuxtLink :to="{ path: '/login', query: { role: createdRole } }" class="btn btn-navy btn-lg" style="width:100%;justify-content:center">Sign in to your account →</NuxtLink>
        </div>

        <!-- FORM -->
        <div v-else>
          <div class="tabs" role="tablist" aria-label="Log in or sign up">
            <NuxtLink :to="{ path: '/login', query: { role: form.role } }" role="tab" aria-selected="false">Log in</NuxtLink>
            <span class="on" role="tab" aria-selected="true">Sign up</span>
          </div>
          <div class="auth-card">
            <p class="eyebrow">{{ isAgent ? 'Agent application' : 'Client sign-up' }}</p>
            <h2>{{ isAgent ? 'Apply as an agent' : 'Create an account' }}</h2>

            <ol class="x-steps" aria-label="Sign-up progress">
              <li v-for="(s, i) in steps" :key="s" :class="{ on: step === i + 1, done: step > i + 1 }" :aria-current="step === i + 1 ? 'step' : undefined">
                <span>{{ step > i + 1 ? '✓' : i + 1 }}</span>{{ s }}
              </li>
            </ol>

            <Transition name="err"><div v-if="serverError" class="alert error" role="alert"><Icon name="alert" />{{ serverError }}</div></Transition>

            <form novalidate @submit.prevent="next">
              <Transition name="swap" mode="out-in">
                <!-- step 1: account -->
                <div v-if="step === 1" key="s1">
                  <div class="role-btns" role="group" aria-label="Account type" style="margin-top:0">
                    <button type="button" :aria-pressed="form.role === 'client'" @click="form.role = 'client'">I’m a client</button>
                    <button type="button" :aria-pressed="form.role === 'agent'" @click="form.role = 'agent'">I’m an agent</button>
                  </div>
                  <div class="x-grid2">
                    <div class="form-row">
                      <label for="name">Full name</label>
                      <input id="name" v-model="form.name" class="input" autocomplete="name" :aria-invalid="touched.s1 && !!accountErrors.name" />
                      <p v-if="touched.s1 && accountErrors.name" class="err" role="alert">{{ accountErrors.name }}</p>
                    </div>
                    <div class="form-row">
                      <label for="s-email">Email</label>
                      <input id="s-email" v-model="form.email" type="email" class="input" autocomplete="email" :aria-invalid="touched.s1 && !!accountErrors.email" />
                      <p v-if="touched.s1 && accountErrors.email" class="err" role="alert">{{ accountErrors.email }}</p>
                    </div>
                    <div class="form-row">
                      <label for="s-pw">Password</label>
                      <div class="pw">
                        <input id="s-pw" v-model="form.password" :type="showPw ? 'text' : 'password'" class="input" autocomplete="new-password" :aria-invalid="touched.s1 && !!accountErrors.password" />
                        <button type="button" class="toggle" :aria-label="showPw ? 'Hide password' : 'Show password'" @click="showPw = !showPw">{{ showPw ? 'HIDE' : 'SHOW' }}</button>
                      </div>
                      <div class="meter" aria-hidden="true"><i v-for="n in 4" :key="n" :class="n <= score ? 'on' + score : ''" /></div>
                      <small style="color:var(--muted)">Strength: {{ scoreText }}</small>
                      <p v-if="touched.s1 && accountErrors.password" class="err" role="alert">{{ accountErrors.password }}</p>
                    </div>
                    <div class="form-row">
                      <label for="s-confirm">Confirm password</label>
                      <input id="s-confirm" v-model="form.confirm" :type="showPw ? 'text' : 'password'" class="input" autocomplete="new-password" :aria-invalid="touched.s1 && !!accountErrors.confirm" />
                      <p v-if="touched.s1 && accountErrors.confirm" class="err" role="alert">{{ accountErrors.confirm }}</p>
                    </div>
                  </div>
                </div>

                <!-- agent step 2 -->
                <div v-else-if="isAgent && step === 2" key="a2">
                  <PrcFields :form="prc" :show="!!touched.s2" prefix="su-" part="info" />
                </div>

                <!-- agent step 3 / client step 2 -->
                <div v-else :key="isAgent ? 'a3' : 'c2'">
                  <PrcFields v-if="isAgent" :form="prc" :show="!!touched.s3" prefix="su-" part="docs" />
                  <BuyerFields v-else :form="buyer" :show="!!touched.s2" prefix="su-" />
                  <div class="form-row" style="margin-top:6px">
                    <label class="check" style="font-weight:500"><input v-model="form.terms" type="checkbox" /><i class="box"><Icon name="check" /></i><span>I confirm these details are mine and consent to BahayHub processing them for account and verification review.</span></label>
                    <p v-if="touched['s' + step] && termsErr" class="err" role="alert">{{ termsErr }}</p>
                  </div>
                </div>
              </Transition>

              <div class="x-actions">
                <button v-if="step > 1" type="button" class="btn btn-ghost btn-lg" @click="back">← Back</button>
                <button class="btn btn-orange btn-lg" :disabled="loading"><span v-if="loading" class="spinner" /><template v-else>{{ last ? (isAgent ? 'Submit application' : 'Create account') : 'Continue →' }}</template></button>
              </div>
            </form>
            <p class="fine" style="margin-top:16px">Already have an account? <NuxtLink :to="{ path: '/login', query: { role: form.role } }" style="color:var(--navy);font-weight:700;text-decoration:underline">Log in</NuxtLink></p>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>
