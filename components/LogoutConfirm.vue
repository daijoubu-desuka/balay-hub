<script setup lang="ts">
const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const cancelButton = ref<HTMLButtonElement | null>(null)
let previousFocus: HTMLElement | null = null

function close() {
  ui.logoutConfirm = false
}

function confirmLogout() {
  auth.logout()
  close()
  ui.toast('You have been logged out.', 'success')
  router.push('/login')
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}

watch(() => ui.logoutConfirm, async open => {
  if (import.meta.client) document.body.style.overflow = open ? 'hidden' : ''
  if (open) {
    previousFocus = document.activeElement as HTMLElement
    await nextTick()
    cancelButton.value?.focus()
  } else {
    previousFocus?.focus()
  }
})

onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="ui.logoutConfirm" class="x-mask" @click.self="close">
        <div class="x-modal" style="width:min(420px,100%)" role="dialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-description">
          <div style="display:flex;align-items:flex-start;gap:12px">
            <div style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#fee2e2;color:#991b1b;flex:none">
              <Icon name="logout" />
            </div>
            <div>
              <h2 id="logout-title" style="font-size:20px">Log out of BahayHub?</h2>
              <p id="logout-description" style="color:var(--muted);margin-top:6px">You will need to sign in again to access your account.</p>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:22px">
            <button ref="cancelButton" type="button" class="btn btn-ghost" @click="close">Cancel</button>
            <button type="button" class="btn" style="background:#991b1b;border-color:#991b1b;color:#fff" @click="confirmLogout">Yes, log out</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
