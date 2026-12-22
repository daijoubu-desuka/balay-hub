<script setup lang="ts">
const auth = useAuthStore()
const creds = useCredentialStore()
const ui = useUiStore()
const cred = computed(() => (auth.user ? creds.of(auth.user.id) : undefined))
const form = reactive(newPrcForm())
const show = ref(false)
const open = ref(false)
const submitting = ref(false)
const canSubmit = computed(() => !cred.value || cred.value.status === 'Rejected' || cred.value.status === 'Expired' || open.value)
const checklist = computed(() => {
  const e = prcErrors(form)
  return [
    ['License number (7 digits)', !e.no], ['License type', true], ['Expiry date in the future', !e.expiry],
    ['Clear photo of the license', !e.file], ['Experience, areas, TIN (and broker if salesperson)', !(e.years || e.areas || e.tin || e.broker)],
    ['Required documents (ID, resume, clearance, photo, PTR)', !PRC_DOCS.some(d => e[d.key])], ['Consent box ticked', !e.consent]
  ] as [string, boolean][]
})

async function submit() {
  if (submitting.value) return
  show.value = true
  if (Object.keys(prcErrors(form)).length || !auth.user || !auth.accessToken) { ui.toast('Please fix the highlighted fields and sign in again.', 'error'); return }
  submitting.value = true
  try {
    await creds.submit(form, auth.accessToken)
    Object.assign(form, newPrcForm()); show.value = false; open.value = false
    ui.toast('License and evidence submitted for admin review.', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'Your verification documents could not be uploaded.', 'error')
  } finally {
    submitting.value = false
  }
}
const cls = (s: string) => (s === 'Verified' ? 'paid' : s === 'Pending review' ? 'pending' : 'refunded')
</script>

<template>
  <div class="ws-panel-fade ws-grid2">
    <div class="ws-card">
      <p class="ws-card-eyebrow">PRC verification</p>
      <h3 class="ws-card-title">Your license status</h3>
      <p v-if="creds.error" class="err" role="alert">{{ creds.error }}</p>
      <template v-if="cred">
        <p style="margin:10px 0"><span class="x-pill" :class="cls(cred.status)">{{ cred.status }}</span> <VerifiedBadge v-if="cred.status === 'Verified'" /></p>
        <div class="x-match" style="margin:12px 0">
          <IdCard :src="cred.licenseUrl" :type="cred.licenseMimeType" :file-name="cred.document" kind="prc" label="PRC license" />
          <figure class="x-idcard"><img v-if="cred.photoUrl" :src="cred.photoUrl" alt="Your submitted 2x2 photo" class="x-selfie" /><div v-else class="x-selfie x-noface">No photo</div><figcaption>Your submitted 2x2 photo</figcaption></figure>
        </div>
        <p class="x-muted">{{ maskPrc(cred.prcLicenseNo) }} · {{ cred.licenseType }} · expires {{ fmtMonth(cred.expiryDate) }}</p>
        <p v-if="cred.status === 'Rejected'" class="x-reason">Reason: {{ cred.rejectionReason }}</p>
        <p class="ws-card-eyebrow" style="margin:16px 0 6px">Submitted documents</p>
        <ul class="x-files x-evidence-files" aria-label="Submitted documents">
          <li>
            <span>PRC license</span>
            <div class="x-evidence-item">
              <b>{{ cred.document }}</b>
              <CredentialEvidenceView v-if="cred.licenseUrl" :url="cred.licenseUrl" :file-name="cred.document" :type="cred.licenseMimeType" />
              <small v-else class="x-muted">The uploaded document link is not available.</small>
            </div>
          </li>
          <li v-for="f in cred.files" :key="f.label">
            <span>{{ f.label }}</span>
            <div class="x-evidence-item">
              <b>{{ f.name }}</b>
              <CredentialEvidenceView v-if="f.url" :url="f.url" :file-name="f.name" :type="f.type" />
              <small v-else class="x-muted">The uploaded document link is not available.</small>
            </div>
          </li>
          <li v-if="!cred.licenseUrl && !cred.files.some(file => file.url)" class="x-muted">
            Document previews are unavailable for this application.
          </li>
        </ul>
        <p v-if="cred.status === 'Pending review'" class="x-muted" style="margin-top:8px">An admin is reviewing your license. You can use the rest of the workspace meanwhile.</p>
        <button v-if="cred.status === 'Verified' && !open" class="btn btn-ghost btn-sm" style="margin-top:12px" @click="open = true">Submit a renewed license</button>
      </template>
      <p v-else class="x-muted" style="margin-top:8px">You have not submitted a PRC license yet.</p>
      <p class="ws-card-eyebrow" style="margin-top:20px">Requirements</p>
      <ul class="x-check" aria-label="Requirements checklist">
        <li v-for="[t, ok] in checklist" :key="t"><span :class="{ ok }" aria-hidden="true">{{ ok ? '✓' : '○' }}</span>{{ t }}<span class="sr-only">{{ ok ? ' (done)' : ' (not done)' }}</span></li>
      </ul>
      <p class="x-muted" style="font-size:12px;margin-top:10px">Not verified yet? You cannot post or publish listings until an admin approves your license.</p>
    </div>
    <div class="ws-card">
      <h3 class="ws-card-title">{{ cred ? 'Resubmit your license' : 'Submit your license' }}</h3>
      <form v-if="canSubmit" novalidate @submit.prevent="submit">
        <PrcFields :form="form" :show="show" prefix="av-" />
        <button type="submit" class="btn btn-orange" :disabled="submitting">{{ submitting ? 'Saving evidence…' : 'Submit for review →' }}</button>
      </form>
      <p v-else class="x-muted">A submission is {{ cred?.status === 'Verified' ? 'already verified' : 'under review' }}. This form opens again if it is rejected.</p>
    </div>
  </div>
</template>
