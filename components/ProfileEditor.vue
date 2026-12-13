<script setup lang="ts">
// Profile card for every role: update the name, photo, phone, title and short "about".
const auth = useAuthStore()
const profiles = useProfileStore()
const ui = useUiStore()

const p = computed(() => profiles.of(auth.user!.id))
const form = reactive({ name: '', photo: '', phone: '', title: '', about: '' })
const touched = ref(false)
const photoErr = ref('')
const saveError = ref('')
const saving = ref(false)
const passwordForm = reactive({ current: '', next: '', confirm: '' })
const passwordTouched = ref(false)
const passwordSaving = ref(false)
const passwordError = ref('')
const selectedPhoto = ref<File | null>(null)
const removePhotoRequested = ref(false)
const fileIn = ref<HTMLInputElement | null>(null)
const router = useRouter()
const reset = () => {
  Object.assign(form, { name: p.value.name, photo: p.value.photo, phone: p.value.phone, title: p.value.title, about: p.value.about })
  selectedPhoto.value = null
  removePhotoRequested.value = false
  photoErr.value = ''
  if (fileIn.value) fileIn.value.value = ''
}
reset()

const shown = computed(() => form.photo || (removePhotoRequested.value ? '' : p.value.photo))
const errors = computed(() => {
  const e: Record<string, string> = {}
  const name = form.name.trim()
  const nameParts = splitProfileName(name)
  if (!nameParts) e.name = 'Enter your first and last name.'
  else if (nameParts.firstName.length > 60 || nameParts.lastName.length > 60) e.name = 'Keep each name part under 60 characters.'
  else if (!/^[A-Za-zñÑ\s.-]+$/.test(name)) e.name = 'Use letters, spaces, periods, or hyphens in your name.'
  if (form.phone && !isPhone(form.phone)) e.phone = 'Use a PH mobile number, for example 09171234567.'
  if (form.title.length > 60) e.title = 'Keep the title under 60 characters.'
  if (form.about.length > 280) e.about = 'Keep it under 280 characters.'
  return e
})
const dirty = computed(() => selectedPhoto.value !== null || removePhotoRequested.value || form.name !== p.value.name || form.phone !== p.value.phone || form.title !== p.value.title || form.about !== p.value.about)
const passwordErrors = computed(() => {
  const errors: Record<string, string> = {}
  if (!passwordForm.current) errors.current = 'Enter your current password.'
  if (passwordForm.next.length < 8 || !/[A-Za-z]/.test(passwordForm.next) || !/\d/.test(passwordForm.next)) {
    errors.next = 'Use at least 8 characters with a letter and a number.'
  }
  if (passwordForm.confirm !== passwordForm.next) errors.confirm = 'The new passwords do not match.'
  return errors
})

async function pick(e: Event) {
  photoErr.value = ''
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (!f) return
  if (!['image/jpeg', 'image/png'].includes(f.type)) { photoErr.value = 'Use a JPG or PNG image.'; input.value = ''; return }
  if (f.size > 2 * 1024 * 1024) { photoErr.value = 'The photo must be 2 MB or smaller.'; input.value = ''; return }
  form.photo = await toThumb(f, 320)
  selectedPhoto.value = f
  removePhotoRequested.value = false
}
function discardPhoto() {
  form.photo = ''
  selectedPhoto.value = null
  removePhotoRequested.value = !!p.value.photo
}
async function save() {
  if (saving.value) return
  touched.value = true
  if (Object.keys(errors.value).length) { ui.toast('Please fix the highlighted fields.', 'error'); return }
  if (photoErr.value) { ui.toast(photoErr.value, 'error'); return }
  saveError.value = ''
  if (!auth.user || !auth.accessToken) return
  saving.value = true
  try {
    const changed = await profiles.save(auth.user, { ...form, phone: form.phone.replace(/[\s-]/g, '') }, auth.accessToken)
    if (selectedPhoto.value) await profiles.uploadPhoto(auth.user.id, selectedPhoto.value, auth.accessToken)
    else if (removePhotoRequested.value) await profiles.removePhoto(auth.user.id, auth.accessToken)
    if (!changed && !selectedPhoto.value && !removePhotoRequested.value) {
      ui.toast('Nothing to save yet.')
      return
    }
    selectedPhoto.value = null
    removePhotoRequested.value = false
    reset()
    touched.value = false
    ui.toast('Profile updated.', 'success')
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : 'Your profile could not be saved.'
    ui.toast(saveError.value, 'error')
  } finally {
    saving.value = false
  }
}
async function changePassword() {
  if (passwordSaving.value) return
  passwordTouched.value = true
  passwordError.value = ''
  if (Object.keys(passwordErrors.value).length) return
  passwordSaving.value = true
  try {
    await auth.changeOwnPassword(passwordForm.current, passwordForm.next)
    const role = auth.user?.role ?? 'client'
    auth.clearSession()
    ui.toast('Password changed. Sign in using your new password.', 'success')
    await router.replace({ path: '/login', query: { role } })
  } catch (error) {
    passwordError.value = error instanceof Error ? error.message : 'Your password could not be changed.'
  } finally {
    passwordSaving.value = false
  }
}
const roleLabel = { client: 'Client', agent: 'Agent', admin: 'Administrator' }
</script>

<template>
  <section v-if="auth.user" class="ws-card x-profile">
    <div class="x-profile-top">
      <div class="x-profile-photo">
        <img v-if="shown" :src="shown" :alt="`Profile photo of ${auth.user.name}`" />
        <span v-else aria-hidden="true">{{ auth.initials }}</span>
      </div>
      <div>
        <p class="ws-card-eyebrow">{{ roleLabel[auth.user.role] }} profile</p>
        <h3 class="ws-card-title" style="font-size:20px">{{ auth.user.name }}</h3>
        <p class="x-muted">{{ auth.user.email }}<template v-if="p.updatedAt"> · updated {{ fmtDate(p.updatedAt) }}</template></p>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button type="button" class="btn btn-soft btn-sm" @click="fileIn?.click()">{{ shown ? 'Change photo' : 'Add photo' }}</button>
          <button v-if="form.photo" type="button" class="btn btn-ghost btn-sm" @click="discardPhoto">Remove photo</button>
          <input ref="fileIn" type="file" accept="image/jpeg,image/png" class="sr-only" aria-label="Choose a profile photo" @change="pick" />
        </div>
        <p v-if="photoErr" class="err" role="alert">{{ photoErr }}</p>
        <p v-if="saveError" class="err" role="alert">{{ saveError }}</p>
      </div>
    </div>

    <form novalidate class="x-grid2" style="margin-top:18px" @submit.prevent="save">
      <div class="form-row x-span"><label for="pf-name">Full name</label>
        <input id="pf-name" v-model="form.name" class="input" autocomplete="name" maxlength="121" :aria-invalid="touched && !!errors.name" />
        <p v-if="touched && errors.name" class="err" role="alert">{{ errors.name }}</p></div>
      <div class="form-row"><label for="pf-phone">Mobile number</label>
        <input id="pf-phone" v-model="form.phone" class="input" inputmode="tel" placeholder="09171234567" :aria-invalid="touched && !!errors.phone" />
        <p v-if="touched && errors.phone" class="err" role="alert">{{ errors.phone }}</p></div>
      <div class="form-row"><label for="pf-title">{{ auth.user.role === 'client' ? 'What are you looking for?' : 'Title' }}</label>
        <input id="pf-title" v-model="form.title" class="input" :placeholder="auth.user.role === 'client' ? 'e.g. 3-bedroom house in Libertad' : auth.user.role === 'agent' ? 'e.g. Licensed broker, Libertad' : 'e.g. Platform administrator'" :aria-invalid="touched && !!errors.title" />
        <p v-if="touched && errors.title" class="err" role="alert">{{ errors.title }}</p></div>
      <div class="form-row x-span"><label for="pf-about">About</label>
        <textarea id="pf-about" v-model="form.about" class="input" rows="3" style="height:auto;padding:10px 14px" placeholder="Share a little about yourself" :aria-invalid="touched && !!errors.about" />
        <small class="x-muted">{{ form.about.length }}/280</small>
        <p v-if="touched && errors.about" class="err" role="alert">{{ errors.about }}</p></div>
      <p class="x-muted x-span" style="font-size:12px">Your email can’t be changed here. Profile photos are uploaded to your BahayHub account.</p>
      <div class="x-span" style="display:flex;gap:10px">
        <button class="btn btn-orange" :disabled="!dirty || saving">{{ saving ? 'Saving…' : 'Save profile' }}</button>
        <button v-if="dirty" type="button" class="btn btn-ghost" :disabled="saving" @click="reset">Discard changes</button>
      </div>
    </form>
  </section>
  <section v-if="auth.user" class="ws-card" style="margin-top:16px">
    <h3 class="ws-card-title" style="font-size:20px">Change password</h3>
    <p class="x-muted" style="margin:6px 0 16px">Changing your password signs you out on all devices. Sign in again with the new password.</p>
    <form novalidate class="x-grid2" @submit.prevent="changePassword">
      <div class="form-row"><label for="pw-current">Current password</label>
        <input id="pw-current" v-model="passwordForm.current" type="password" class="input" autocomplete="current-password" :aria-invalid="passwordTouched && !!passwordErrors.current" />
        <p v-if="passwordTouched && passwordErrors.current" class="err" role="alert">{{ passwordErrors.current }}</p></div>
      <div class="form-row"><label for="pw-new">New password</label>
        <input id="pw-new" v-model="passwordForm.next" type="password" class="input" autocomplete="new-password" :aria-invalid="passwordTouched && !!passwordErrors.next" />
        <p v-if="passwordTouched && passwordErrors.next" class="err" role="alert">{{ passwordErrors.next }}</p></div>
      <div class="form-row"><label for="pw-confirm">Confirm new password</label>
        <input id="pw-confirm" v-model="passwordForm.confirm" type="password" class="input" autocomplete="new-password" :aria-invalid="passwordTouched && !!passwordErrors.confirm" />
        <p v-if="passwordTouched && passwordErrors.confirm" class="err" role="alert">{{ passwordErrors.confirm }}</p></div>
      <p v-if="passwordError" class="err x-span" role="alert">{{ passwordError }}</p>
      <div class="x-span"><button class="btn btn-navy" :disabled="passwordSaving">{{ passwordSaving ? 'Changing password…' : 'Change password' }}</button></div>
    </form>
  </section>
</template>
