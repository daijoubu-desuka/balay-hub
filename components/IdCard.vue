<script setup lang="ts">
const { src, kind, label } = defineProps<{ src?: string; kind: 'id' | 'prc'; label: string }>()
const bad = ref(false)
</script>

<template>
  <figure class="x-idcard">
    <img v-if="src && !bad" :src="src" :alt="`${label} submitted by ${name}`" @error="bad = true" />
    <div v-else class="x-idmock" :class="kind" role="img" :aria-label="`${label} image is unavailable`">
      <div class="x-idmock-top">{{ label }}<small>Submitted document</small></div>
      <div class="x-idmock-body"><div><b>Image unavailable</b><small>Use the document link below if available.</small></div></div>
    </div>
    <figcaption>{{ label }}<template v-if="!src"> · image unavailable</template></figcaption>
  </figure>
</template>
