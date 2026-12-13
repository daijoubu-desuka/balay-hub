<script setup lang="ts">
const auth = useAuthStore()
const notify = useNotifyStore()
const router = useRouter()
const ui = useUiStore()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const swing = ref(false)
const list = computed(() => notify.forUser(auth.user).slice(0, 20))
const unread = computed(() => notify.unreadCount)
const newest = computed(() => list.value[0])
let pollTimer: ReturnType<typeof setInterval> | undefined
let polling = false
let refreshQueued = false
const stream = useNotificationStream(refresh)
const connectionLabel = computed(() => stream.status.value === 'connected'
  ? 'Live updates connected.'
  : stream.status.value === 'reconnecting'
    ? 'Reconnecting to live updates. Notifications are checking periodically.'
    : stream.status.value === 'connecting'
      ? 'Connecting to live updates. Notifications are checking periodically.'
      : 'Live updates stopped.')
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`
}

async function go(n: (typeof list.value)[number]) {
  try {
    if (auth.accessToken && !n.read) await notify.read(n.id, auth.accessToken)
    open.value = false
    await router.push(n.link)
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'The notification could not be opened.', 'error')
  }
}
async function refresh() {
  if (!auth.accessToken || document.visibilityState !== 'visible') return
  if (polling) {
    refreshQueued = true
    return
  }
  polling = true
  try {
    await notify.load(auth.accessToken)
  } catch {
    // The store exposes the API error in the open notification panel.
  } finally {
    polling = false
    if (refreshQueued) {
      refreshQueued = false
      void refresh()
    }
  }
}
function startDelivery(token: string) {
  stream.stop()
  if (!token) return
  void refresh()
  stream.start(token)
}
async function readAll() {
  if (!auth.accessToken) return
  try {
    await notify.readAll(auth.accessToken)
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : 'Notifications could not be marked read.', 'error')
  }
}
function onDoc(e: MouseEvent) { if (root.value && !root.value.contains(e.target as Node)) open.value = false }
function onKey(e: KeyboardEvent) { if (e.key === 'Escape') open.value = false }
function onVisibilityChange() { if (document.visibilityState === 'visible') void refresh() }
watch(unread, (n, o) => { if (n > o) { swing.value = true; setTimeout(() => (swing.value = false), 700) } })
onMounted(() => {
  document.addEventListener('click', onDoc)
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibilityChange)
  startDelivery(auth.accessToken)
  pollTimer = setInterval(() => {
    if (stream.status.value !== 'connected') void refresh()
  }, 15000)
})
watch(() => auth.accessToken, startDelivery)
onBeforeUnmount(() => {
  document.removeEventListener('click', onDoc)
  document.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
  stream.stop()
})
</script>

<template>
  <div ref="root" class="x-bell-wrap">
    <button class="icon-btn" :class="{ swing }" :aria-expanded="open" aria-haspopup="dialog" :aria-label="`Notifications, ${unread} unread`" @click.stop="open = !open">
      <Icon name="bell" />
      <span v-if="unread" :key="unread" class="badge-dot x-pop">{{ unread }}</span>
    </button>
    <span class="sr-only" aria-live="polite">{{ newest && !newest.read ? `New notification: ${newest.title}` : '' }} {{ connectionLabel }}</span>
    <Transition name="pop">
      <div v-if="open" class="x-panel" role="dialog" aria-label="Notifications">
        <div class="x-panel-head">
          <b>Notifications</b>
          <button class="ws-link-btn" :disabled="!unread" @click="readAll">Mark all read</button>
        </div>
        <ul v-if="list.length" class="x-notes">
          <li v-for="n in list" :key="n.id">
            <button :class="{ unread: !n.read }" @click="go(n)">
              <span class="x-dot" aria-hidden="true" />
              <span><b>{{ n.title }}</b><span class="sr-only">{{ n.read ? '' : ' (unread)' }}</span><small>{{ n.body }}</small><small class="x-muted">{{ ago(n.createdAt) }}</small></span>
            </button>
          </li>
        </ul>
        <p v-if="notify.error" class="err" role="alert">{{ notify.error }}</p>
        <p v-else-if="!list.length" class="x-empty">You are all caught up.</p>
        <p class="x-panel-foot x-muted" role="status">{{ connectionLabel }}</p>
      </div>
    </Transition>
  </div>
</template>
