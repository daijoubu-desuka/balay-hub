<script setup lang="ts">
import { openPrcEvidence } from '~/composables/useCredentialEvidence'

const props = defineProps<{ fileId: string; fileName: string }>()
const evidence = ref<{ url: string; name: string; type: string } | null>(null)
const loading = ref(false)
const error = ref('')
const isImage = computed(() => !!evidence.value?.type.startsWith('image/'))
const isPdf = computed(() => evidence.value?.type === 'application/pdf')

function clearEvidence() {
  if (evidence.value) URL.revokeObjectURL(evidence.value.url)
  evidence.value = null
}

async function toggleEvidence() {
  error.value = ''
  if (evidence.value) {
    clearEvidence()
    return
  }

  loading.value = true
  try {
    evidence.value = await openPrcEvidence(props.fileId)
  } catch {
    error.value = 'This file could not be opened. It may have been cleared from this browser.'
  } finally {
    loading.value = false
  }
}

watch(() => props.fileId, () => {
  clearEvidence()
  error.value = ''
})
onBeforeUnmount(clearEvidence)
</script>

<template>
  <div class="evidence-viewer">
    <button class="btn btn-ghost btn-sm" :disabled="loading" @click="toggleEvidence">
      {{ loading ? 'Opening…' : evidence ? 'Hide preview' : 'View evidence' }}
    </button>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
    <div v-if="evidence" class="evidence-preview">
      <img v-if="isImage" :src="evidence.url" :alt="`${fileName} submitted as evidence`" />
      <iframe v-else-if="isPdf" :src="evidence.url" :title="`${fileName} submitted as evidence`"></iframe>
      <p v-else class="x-muted">Preview is unavailable for this file type.</p>
      <a :href="evidence.url" target="_blank" rel="noopener noreferrer">Open in new tab</a>
    </div>
  </div>
</template>
