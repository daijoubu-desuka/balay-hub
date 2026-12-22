<script setup lang="ts">
const props = defineProps<{ src?: string; kind: 'id' | 'prc'; label: string; type?: string; fileName?: string }>()
const bad = ref(false)
const isPdf = computed(() => {
  const t = (props.type || '').toLowerCase()
  if (t === 'application/pdf') return true
  if (props.src?.startsWith('data:application/pdf')) return true
  return /\.pdf(\?|#|$)/i.test(props.fileName || props.src || '')
})
watch(() => props.src, () => { bad.value = false })
</script>

<template>
  <figure class="x-idcard">
    <iframe
      v-if="src && isPdf"
      :src="src"
      :title="`${label} PDF document`"
      class="x-idpdf"
    />
    <img v-else-if="src && !bad" :src="src" :alt="`${label} submitted document`" @error="bad = true" />
    <div v-else class="x-idmock" :class="kind" role="img" :aria-label="`${label} image is unavailable`">
      <div class="x-idmock-top">{{ label }}<small>Submitted document</small></div>
      <div class="x-idmock-body"><div><b>Preview unavailable</b><small>Use the document link below if available.</small></div></div>
    </div>
    <figcaption>{{ label }}<template v-if="isPdf && src"> · PDF document</template><template v-else-if="!src || bad"> · preview unavailable</template></figcaption>
  </figure>
</template>
