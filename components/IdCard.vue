<script setup lang="ts">
const p = defineProps<{ src?: string; face?: string; name: string; kind: 'id' | 'prc'; label: string; number: string }>()
const bad = ref(false)
</script>

<template>
  <figure class="x-idcard">
    <img v-if="src && !bad" :src="src" :alt="`${label} submitted by ${name}`" @error="bad = true" />
    <div v-else class="x-idmock" :class="kind"><div class="x-idmock-top">{{ label }}</div><p class="x-muted">No document image is available.</p></div>
    <figcaption>{{ label }}</figcaption>
  </figure>
</template>
