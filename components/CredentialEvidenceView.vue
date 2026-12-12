<script setup lang="ts">
const props = defineProps<{ url: string; fileName: string; type?: string }>()
const evidence = ref<{ url: string; name: string; type: string } | null>(null)
const isImage = computed(() => !!evidence.value?.type.startsWith('image/'))
const isPdf = computed(() => evidence.value?.type === 'application/pdf')

function clearEvidence() {
  evidence.value = null
}

function toggleEvidence() {
  if (evidence.value) {
    clearEvidence()
    return
  }

  evidence.value = { url: props.url, name: props.fileName, type: props.type || '' }
}

watch(() => props.url, () => {
  clearEvidence()
})
</script>

<template>
  <div class="evidence-viewer">
    <button class="btn btn-ghost btn-sm" @click="toggleEvidence">
      {{ evidence ? 'Hide preview' : 'View evidence' }}
    </button>
    <div v-if="evidence" class="evidence-preview">
      <img v-if="isImage" :src="evidence.url" :alt="`${fileName} submitted as evidence`" />
      <iframe v-else-if="isPdf" :src="evidence.url" :title="`${fileName} submitted as evidence`"></iframe>
      <p v-else class="x-muted">Preview is unavailable for this file type.</p>
      <a :href="evidence.url" target="_blank" rel="noopener noreferrer">Open in new tab</a>
    </div>
  </div>
</template>
