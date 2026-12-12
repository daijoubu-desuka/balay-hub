<script setup lang="ts">
const ui = useUiStore()
const closeOnEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape') ui.brokerOpen = false
}

watch(() => ui.brokerOpen, v => { if (import.meta.client) document.body.style.overflow = v ? 'hidden' : '' }, { immediate: true })
onMounted(() => document.addEventListener('keydown', closeOnEscape))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', closeOnEscape)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="ui.brokerOpen" class="drawer-mask" style="display:grid;place-items:center;padding:16px;z-index:200" @click.self="ui.brokerOpen = false">
        <div class="panel" style="width:min(520px,100%);max-height:92vh;overflow:auto" role="dialog" aria-modal="true" aria-labelledby="broker-title">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px">
            <div>
              <p class="eyebrow">Explore Butuan real estate</p>
              <h2 id="broker-title" style="font-size:22px;margin-top:6px">Find the right next step</h2>
              <p style="color:var(--muted);margin-top:6px">Choose a property to send an inquiry, or contact an agent directly. General broker requests are not supported by the current service.</p>
            </div>
            <button class="icon-btn" aria-label="Close" @click="ui.brokerOpen = false"><Icon name="close" /></button>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <NuxtLink to="/browse" class="btn btn-orange" @click="ui.brokerOpen = false">Browse properties</NuxtLink>
            <NuxtLink to="/agents" class="btn btn-ghost" @click="ui.brokerOpen = false">Find an agent</NuxtLink>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
