<!--
FRONTEND FILE GUIDE:
- This is the root Nuxt application shell.
- NuxtPage is replaced by the current route from pages/.
- Add app-wide UI wrappers here, but keep page-specific markup inside pages/.
-->
<template>
  <div>
    <SplashScreen />
    <a href="#main" class="skip">Skip to main content</a>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <LazyBrokerModal v-if="ui.brokerOpen" />
    <LogoutConfirm />
    <ToastHost />
  </div>
</template>

<script setup lang="ts">
const ui = useUiStore()
</script>
