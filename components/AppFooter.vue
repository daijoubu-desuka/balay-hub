<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()
const authReady = ref(false)
const isWorkspaceRole = computed(() => authReady.value && (auth.user?.role === 'agent' || auth.user?.role === 'admin'))

onMounted(() => { authReady.value = true })

function isCurrentExplorePage(path: string, query?: string) {
  return route.path === path && (query === undefined || route.query.q === query)
}
</script>

<template>
  <footer v-if="!isWorkspaceRole" class="footer">
    <div class="wrap">
      <div class="foot-grid">
        <div class="foot-brand">
          <NuxtLink to="/" aria-label="BahayHub home" :aria-current="isCurrentExplorePage('/') ? 'page' : undefined"><Logo :size="28" /></NuxtLink>
          <p>Browser-based property service for Butuan City. Listings and accounts stay on this device.</p>
          <span class="local"><Icon name="shield" /> BUTUAN CITY · LOCAL SERVICE</span>
        </div>
        <div>
          <h4>Explore properties</h4>
          <ul class="foot-explore-links">
            <li><NuxtLink to="/browse?q=Villa Kananga" :aria-current="isCurrentExplorePage('/browse', 'Villa Kananga') ? 'page' : undefined">Condos in Villa Kananga</NuxtLink></li>
            <li><NuxtLink to="/browse?q=J.C. Aquino" :aria-current="isCurrentExplorePage('/browse', 'J.C. Aquino') ? 'page' : undefined">Homes near J.C. Aquino Avenue</NuxtLink></li>
            <li><NuxtLink to="/browse?q=Baan Riverside" :aria-current="isCurrentExplorePage('/browse', 'Baan Riverside') ? 'page' : undefined">House &amp; Lots in Baan Riverside</NuxtLink></li>
            <li><NuxtLink to="/commercial" :aria-current="isCurrentExplorePage('/commercial') ? 'page' : undefined">Commercial spaces in Bancasi</NuxtLink></li>
            <li><NuxtLink to="/new-developments" :aria-current="isCurrentExplorePage('/new-developments') ? 'page' : undefined">Pre-selling Turnkey Projects</NuxtLink></li>
          </ul>
        </div>
      </div>
      <div class="legal">
        <nav aria-label="Legal documents">
          <NuxtLink to="/privacy-policy" :aria-current="isCurrentExplorePage('/privacy-policy') ? 'page' : undefined">Privacy Policy</NuxtLink>
          <NuxtLink to="/terms-of-service" :aria-current="isCurrentExplorePage('/terms-of-service') ? 'page' : undefined">Terms of Service</NuxtLink>
          <NuxtLink to="/disclosures" :aria-current="isCurrentExplorePage('/disclosures') ? 'page' : undefined">Disclosures</NuxtLink>
        </nav>
        <p>© 2026 BahayHub · Butuan City</p>
      </div>
    </div>
  </footer>
</template>
