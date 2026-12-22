<script setup lang="ts">
import type { Role } from '~/stores/auth'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Log in | BahayHub Butuan' })

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

const role = ref<Role>((['client', 'agent', 'admin'].includes(route.query.role as string) ? route.query.role : 'client') as Role)
const form = reactive({ email: '', password: '' })
const touched = reactive({ email: false, password: false })
const showPw = ref(false)
const loading = ref(false)
const serverError = ref('')
const humanVerified = ref(false)
const humanCheckError = ref('')
const humanCheckRef = ref<{ reset: () => void } | null>(null)
const forgotOpen = ref(false)
const resetEmail = ref('')
const resetLoading = ref(false)
const resetMessage = ref('')
const resetError = ref('')

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const errors = computed(() => ({
  email: !form.email.trim() ? 'Please enter your email.' : !isEmail(form.email) ? 'Enter a valid email address.' : '',
  password: !form.password ? 'Please enter your password.' : form.password.length < 6 ? 'Password must be at least 6 characters.' : ''
}))
watch(role, () => {
  serverError.value = ''
  humanCheckError.value = ''
  humanCheckRef.value?.reset()
})
watch(humanVerified, verified => {
  if (verified) humanCheckError.value = ''
})
watch(() => auth.user, u => {
  if (!u) return
  const dest = u.role === 'agent' ? '/agent' : u.role === 'admin' ? '/admin' : '/'
  router.replace((route.query.redirect as string) || dest)
}, { immediate: true })

async function submit() {
  touched.email = touched.password = true
  serverError.value = ''
  humanCheckError.value = ''
  if (!humanVerified.value) {
    humanCheckError.value = 'Please complete the security check before signing in.'
    return
  }
  if (errors.value.email || errors.value.password) return
  loading.value = true
  const res = await auth.login(form.email, form.password, role.value)
  loading.value = false
  if (!res.ok) { serverError.value = res.error || 'Could not sign in.'; return }
  ui.toast(`Welcome back! Signed in as ${role.value}.`, 'success')
  const dest = role.value === 'agent' ? '/agent' : role.value === 'admin' ? '/admin' : '/'
  router.push((route.query.redirect as string) || dest)
}

async function requestPasswordReset() {
  resetMessage.value = ''
  resetError.value = ''
  if (!isEmail(resetEmail.value)) {
    resetError.value = 'Enter a valid email address.'
    return
  }
  if (resetLoading.value) return
  resetLoading.value = true
  try {
    const result = await auth.requestPasswordReset(resetEmail.value)
    resetMessage.value = result.message
  } catch (error) {
    resetError.value = error instanceof Error ? error.message : 'The password reset request could not be sent.'
  } finally {
    resetLoading.value = false
  }
}
</script>

<template>
  <div class="wrap auth">
    <div class="auth-copy">
      <p class="eyebrow">BahayHub · Butuan City</p>
      <h1>{{ cap(role) }} workspace sign-in.</h1>
      <p>Sign in to your {{ cap(role) }} workspace using your registered BahayHub account.</p>
      <ul>
        <li v-if="role === 'client'"><span class="tick"><Icon name="check" /></span>Save homes, request viewings, and review local offer drafts.</li>
        <li v-else-if="role === 'agent'"><span class="tick"><Icon name="check" /></span>Review your listings and incoming viewing requests.</li>
        <li v-else><span class="tick"><Icon name="check" /></span>Oversee listings, agents and client accounts in one place.</li>
        <li><span class="tick"><Icon name="check" /></span>Manage your profile preferences and account records.</li>
      </ul>
    </div>

    <div class="auth-card-wrap">
      <div class="tabs" role="tablist" aria-label="Log in or sign up">
        <span class="on" role="tab" aria-selected="true">Log in</span>
        <NuxtLink to="/signup" role="tab" aria-selected="false">Sign up</NuxtLink>
      </div>
    <div class="auth-card">
      <p class="eyebrow">BahayHub account</p>
      <h2>Sign in as {{ cap(role) }}</h2>
      <p class="role-hint">
        <template v-if="role === 'client'">Browse saved homes, manage viewing requests and offers.</template>
        <template v-else-if="role === 'agent'">Review assigned requests, manage listings and appointments.</template>
        <template v-else>Oversee agents, review the client queue and manage listings.</template>
      </p>

      <Transition name="err"><div v-if="serverError" class="alert error" role="alert"><Icon name="alert" />{{ serverError }}</div></Transition>

      <form novalidate @submit.prevent="submit">
        <div class="form-row">
          <label for="email">Email</label>
          <input id="email" v-model="form.email" type="email" class="input" placeholder="name@example.com" autocomplete="email" :aria-invalid="touched.email && !!errors.email" aria-describedby="email-err" @blur="touched.email = true" />
          <Transition name="err"><p v-if="touched.email && errors.email" id="email-err" class="err" role="alert">{{ errors.email }}</p></Transition>
        </div>
        <div class="form-row">
          <label for="password">Password</label>
          <div class="pw">
            <input id="password" v-model="form.password" :type="showPw ? 'text' : 'password'" class="input" placeholder="Enter your password" autocomplete="current-password" :aria-invalid="touched.password && !!errors.password" aria-describedby="pw-err" @blur="touched.password = true" />
            <button type="button" class="toggle" :aria-label="showPw ? 'Hide password' : 'Show password'" @click="showPw = !showPw">{{ showPw ? 'HIDE' : 'SHOW' }}</button>
          </div>
          <Transition name="err"><p v-if="touched.password && errors.password" id="pw-err" class="err" role="alert">{{ errors.password }}</p></Transition>
        </div>
        <HumanCheck ref="humanCheckRef" v-model="humanVerified" :error="humanCheckError" />
        <button class="btn btn-navy btn-lg" style="width:100%" :disabled="loading">
          <span v-if="loading" class="spinner" /><template v-else>Sign in to {{ cap(role) }} workspace</template>
        </button>
      </form>

      <div class="row-between">
        <button type="button" @click="forgotOpen = !forgotOpen; resetEmail = form.email; resetMessage = ''; resetError = ''">Forgot password?</button>
        <NuxtLink v-if="role !== 'admin'" :to="{ path: '/signup', query: { role } }">Create a {{ cap(role) }} profile</NuxtLink>
      </div>
      <form v-if="forgotOpen" class="form-row" style="margin-top:12px" @submit.prevent="requestPasswordReset">
        <label for="reset-email">Email for password reset</label>
        <input id="reset-email" v-model="resetEmail" type="email" class="input" autocomplete="email" :aria-invalid="!!resetError" />
        <p v-if="resetError" class="err" role="alert">{{ resetError }}</p>
        <p v-if="resetMessage" class="x-muted" role="status">{{ resetMessage }}</p>
        <button class="btn btn-ghost btn-sm" :disabled="resetLoading">{{ resetLoading ? 'Sending…' : 'Request password reset' }}</button>
      </form>

      <div class="role-cards" role="group" aria-label="Choose workspace">
        <button type="button" :aria-pressed="role === 'client'" @click="role = 'client'">
          <span class="rc-icon"><Icon name="home" /></span>
          <span class="rc-label">Client</span>
          <span class="rc-desc">Save homes &amp; request viewings</span>
        </button>
        <button type="button" :aria-pressed="role === 'agent'" @click="role = 'agent'">
          <span class="rc-icon"><Icon name="list" /></span>
          <span class="rc-label">Agent</span>
          <span class="rc-desc">Listings, requests &amp; appointments</span>
        </button>
        <button type="button" :aria-pressed="role === 'admin'" @click="role = 'admin'">
          <span class="rc-icon"><Icon name="shield" /></span>
          <span class="rc-label">Admin</span>
          <span class="rc-desc">Oversee agents, listings &amp; queue</span>
        </button>
      </div>
      <p class="fine">Sign-in is handled by the BahayHub service. Your active session token is kept in this browser until you sign out or the session expires.</p>
    </div>
    </div>
  </div>
</template>
