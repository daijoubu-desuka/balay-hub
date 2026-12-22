<script setup lang="ts">
const props = defineProps<{ url: string; fileName: string; type?: string }>()
const expanded = ref(false)
const imgFailed = ref(false)

function inferMimeType(url: string, fileName: string, explicitType?: string): string {
  const normalized = (explicitType || '').trim().toLowerCase()
  if (normalized && normalized !== 'application/octet-stream') return normalized
  if (url.startsWith('data:')) {
    const match = url.match(/^data:([^;,]+)/i)
    if (match?.[1]) return match[1].toLowerCase()
  }
  const candidate = `${fileName} ${url}`.split('?')[0].split('#')[0].toLowerCase()
  if (/\.(jpe?g)$/.test(candidate)) return 'image/jpeg'
  if (/\.png$/.test(candidate)) return 'image/png'
  if (/\.webp$/.test(candidate)) return 'image/webp'
  if (/\.gif$/.test(candidate)) return 'image/gif'
  if (/\.svg$/.test(candidate)) return 'image/svg+xml'
  if (/\.pdf$/.test(candidate)) return 'application/pdf'
  if (/\.txt$/.test(candidate)) return 'text/plain'
  return ''
}

const resolvedType = computed(() => inferMimeType(props.url, props.fileName, props.type))
const isImage = computed(() => resolvedType.value.startsWith('image/') && !imgFailed.value)
const isPdf = computed(() => resolvedType.value === 'application/pdf')

function toggleEvidence() {
  expanded.value = !expanded.value
  if (expanded.value) imgFailed.value = false
}

watch(() => props.url, () => {
  expanded.value = false
  imgFailed.value = false
})
</script>

<template>
  <div class="evidence-viewer">
    <div class="evidence-actions">
      <button type="button" class="btn btn-ghost btn-sm" @click="toggleEvidence">
        {{ expanded ? 'Hide preview' : 'View file' }}
      </button>
      <a class="btn btn-soft btn-sm" :href="url" target="_blank" rel="noopener noreferrer">Open ↗</a>
    </div>
    <div v-if="expanded" class="evidence-preview">
      <img
        v-if="isImage"
        :src="url"
        :alt="`${fileName} submitted as verification document`"
        @error="imgFailed = true"
      />
      <iframe
        v-else-if="isPdf"
        :src="url"
        :title="`${fileName} submitted as verification document`"
      ></iframe>
      <p v-else class="x-muted">
        {{ imgFailed ? 'Could not render this image inline.' : 'Inline preview is unavailable for this file type.' }}
        Use the link below to open or download it.
      </p>
      <div class="evidence-links">
        <a :href="url" target="_blank" rel="noopener noreferrer">Open in new tab</a>
        <a :href="url" :download="fileName">Download</a>
      </div>
    </div>
  </div>
</template>
