<script setup lang="ts">
const ui = useUiStore()
</script>

<template>
  <section class="cta" aria-labelledby="cta-h">
    <div class="ico"><Icon name="broker" /></div>
    <div>
      <p class="eyebrow">Explore Butuan real estate</p>
      <h2 id="cta-h">Can’t find your exact dream property?</h2>
      <p>Browse Butuan listings, contact an agent, and request a viewing directly from a property page.</p>
    </div>
    <div class="cta-actions">
      <button class="btn btn-orange btn-lg" @click="ui.brokerOpen = true"><Icon name="search" /> Explore options</button>
      <NuxtLink to="/new-developments#faq" class="btn btn-glass btn-lg">View Buyer FAQ</NuxtLink>
    </div>
  </section>
</template>
