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
