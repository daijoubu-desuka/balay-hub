<script setup lang="ts">
import { canMessage, MAX_MSG, type Msg, type Person, type Thread } from '~/stores/messages'

const auth = useAuthStore()
const msgs = useMessageStore()
const creds = useCredentialStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const face = useFace()

const me = computed<Person | null>(() => (auth.user ? { id: auth.user.id, name: auth.user.name, role: auth.user.role, photoUrl: auth.user.photoUrl } : null))
const q = ref('')
const activeId = ref('')
const conv = ref(false) // mobile: show the conversation pane
const draft = ref('')
const err = ref('')
const composer = ref<HTMLTextAreaElement | null>(null)
const log = ref<HTMLElement | null>(null)
const target = ref('')

const other = (t: Thread) => t.a.id === me.value?.id ? t.b : t.a
const threads = computed(() => msgs.mine(me.value).filter(t => {
  const s = q.value.trim().toLowerCase()
  return !s || `${other(t).name} ${t.topic} ${t.propertyTitle}`.toLowerCase().includes(s)
}))
const active = computed(() => msgs.threads.find(t => t.id === activeId.value && me.value && [t.a.id, t.b.id].includes(me.value.id)))
const people = computed<Person[]>(() => me.value ? msgs.contacts.filter(person => canMessage(me.value!, person)) : [])
const initials = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase()
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })
const day = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric' })
const last = (t: Thread) => t.messages.at(-1)
const quick = ['Tomorrow 3 PM works', 'Please send your preferred date', 'The unit is still available']
let pollTimer: ReturnType<typeof setInterval> | undefined
let polling = false

// messages with day separators
const items = computed(() => {
  const out: ({ type: 'day'; label: string; id: string } | { type: 'message'; id: string; message: Msg })[] = []
  let d = ''
  for (const m of active.value?.messages ?? []) {
    const k = day(m.at)
    if (k !== d) { d = k; out.push({ type: 'day', label: k, id: 'd-' + k }) }
    out.push({ type: 'message', id: m.id, message: m })
  }
  return out
})

async function open(id: string) {
  if (!me.value || !auth.accessToken) return
  activeId.value = id
  if (route.query.t !== id) router.replace({ query: { ...route.query, t: id } })
  conv.value = true
  err.value = ''
  try {
    await msgs.loadMessages(id, auth.accessToken)
    await msgs.markRead(id, me.value.id, auth.accessToken)
    await nextTick()
    composer.value?.focus()
    scroll()
  } catch (error) {
    err.value = error instanceof Error ? error.message : 'This conversation could not be opened.'
    ui.toast(err.value, 'error')
  }
}
function scroll() { nextTick(() => { if (log.value) log.value.scrollTop = log.value.scrollHeight }) }
async function start() {
  const p = people.value.find(x => x.id === target.value)
  if (!p || !me.value || !auth.accessToken) return
  err.value = ''
  try {
    const id = await msgs.open(me.value, p, auth.accessToken)
    await open(id)
  } catch (error) {
    err.value = error instanceof Error ? error.message : 'A conversation could not be started.'
    ui.toast(err.value, 'error')
  }
  target.value = ''
}
async function send(text = draft.value) {
  err.value = ''
  const t = text.trim()
  if (!t) err.value = 'Write a message first.'
  else if (t.length > MAX_MSG) err.value = `Keep it under ${MAX_MSG} characters.`
  if (err.value) { ui.toast(err.value, 'error'); return }
  if (!me.value || !active.value || !auth.accessToken) return
  try {
    await msgs.send(active.value.id, t, auth.accessToken)
    draft.value = ''
    scroll()
  } catch (error) {
    err.value = error instanceof Error ? error.message : 'Your message could not be sent.'
    ui.toast(err.value, 'error')
  }
}
function onKey(e: KeyboardEvent) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }

watch(() => active.value?.messages.length, scroll)
onMounted(async () => {
  if (!auth.user || !auth.accessToken) return
  try {
    if (!msgs.loaded) await msgs.load(auth.user, auth.accessToken)
    const t = String(route.query.t || '')
    if (t) await open(t)
  } catch (error) {
    err.value = error instanceof Error ? error.message : 'Messages could not be loaded.'
  }
  pollTimer = setInterval(async () => {
    if (polling || document.visibilityState !== 'visible' || !me.value || !auth.accessToken) return
    polling = true
    try {
      await msgs.refreshList(me.value, auth.accessToken)
      if (activeId.value) {
        await msgs.pollMessages(activeId.value, auth.accessToken)
        if (me.value) await msgs.markRead(activeId.value, me.value.id, auth.accessToken)
      }
    } catch (error) {
      msgs.error = error instanceof Error ? error.message : 'Live messages could not be refreshed.'
    } finally {
      polling = false
    }
  }, 4000)
})
onBeforeUnmount(() => { if (pollTimer) clearInterval(pollTimer) })
// a notification link to another thread while this panel is already open
watch(() => route.query.t, t => { if (t && t !== activeId.value) open(String(t)) })
</script>

<template>
  <div class="ws-panel-fade">
    <div class="x-msgs" :class="{ conv }">
      <div class="x-list">
        <div class="x-list-head">
          <label class="sr-only" for="ms-search">Search conversations</label>
          <input id="ms-search" v-model="q" class="input" type="search" placeholder="Search conversations" style="height:40px" />
          <div class="x-new">
            <label class="sr-only" for="ms-new">Start a new conversation</label>
            <select id="ms-new" v-model="target" class="input" style="height:38px"><option value="">New message to…</option><option v-for="p in people" :key="p.id" :value="p.id">{{ p.name }} ({{ p.role }})</option></select>
            <button class="btn btn-navy btn-sm" :disabled="!target" @click="start">Start</button>
          </div>
        </div>
        <TransitionGroup name="row" tag="div" class="x-threads">
          <button v-for="t in threads" :key="t.id" class="x-thread" :class="{ active: t.id === activeId }" @click="open(t.id)">
            <span class="ws-thread-avatar" aria-hidden="true"><img v-if="face(other(t).id)" :src="face(other(t).id)" alt="" class="x-ava-img" /><template v-else>{{ initials(other(t).name) }}</template></span>
            <span class="x-thread-body">
              <span class="x-thread-top"><b>{{ other(t).name }}</b><small>{{ last(t) ? time(last(t)!.at) : '' }}</small></span>
              <span class="x-chips">
                <span class="x-role" :class="other(t).role">{{ other(t).role }}</span>
                <VerifiedBadge v-if="other(t).role === 'agent' && creds.isVerified(other(t).id)" />
              </span>
              <small class="x-muted">{{ t.propertyTitle || t.topic }}</small>
              <span class="ws-thread-snippet">{{ last(t)?.text ?? 'No messages yet' }}</span>
            </span>
            <span v-if="msgs.unreadIn(t, me!.id)" :key="msgs.unreadIn(t, me!.id)" class="x-unread" :aria-label="`${msgs.unreadIn(t, me!.id)} unread`">{{ msgs.unreadIn(t, me!.id) }}</span>
          </button>
        </TransitionGroup>
        <p v-if="msgs.error" class="err" role="alert">{{ msgs.error }}</p>
        <p v-if="!threads.length" class="x-empty">No conversations found.</p>
      </div>

      <div class="x-conv">
        <template v-if="active">
          <div class="x-conv-head">
            <button class="btn btn-ghost btn-sm x-back" @click="conv = false">← Back</button>
            <div><b>{{ other(active).name }}</b> <span class="x-role" :class="other(active).role">{{ other(active).role }}</span>
              <p class="x-muted" style="font-size:12px">{{ active.topic }}</p></div>
          </div>
          <NuxtLink v-if="active.propertyId" :to="`/property/${active.propertyId}`" class="x-propchip"><Icon name="home" /> {{ active.propertyTitle }} <span>View listing →</span></NuxtLink>
          <div ref="log" class="x-log" role="log" aria-live="polite" aria-label="Conversation">
            <TransitionGroup name="bubble">
              <template v-for="row in items" :key="row.id">
                <p v-if="row.type === 'day'" class="x-day">{{ row.label }}</p>
                <div v-else class="x-bubble" :class="row.message.from === me!.id ? 'mine' : 'theirs'">
                  <p>{{ row.message.text }}</p>
                  <small>{{ time(row.message.at) }}<template v-if="row.message.from === me!.id"> · <span aria-hidden="true">{{ row.message.read ? '✓✓' : '✓' }}</span><span class="sr-only">{{ row.message.read ? 'Read' : 'Sent' }}</span></template></small>
                </div>
              </template>
            </TransitionGroup>
            <p v-if="!active.messages.length" class="x-empty">Say hello to {{ other(active).name }}.</p>
          </div>
          <div v-if="me!.role === 'agent'" class="x-quick" role="group" aria-label="Quick replies">
            <button v-for="r in quick" :key="r" type="button" class="pill" @click="send(r)">{{ r }}</button>
          </div>
          <form class="x-composer" novalidate @submit.prevent="send()">
            <label class="sr-only" for="ms-text">Message</label>
            <textarea id="ms-text" ref="composer" v-model="draft" class="input" rows="2" placeholder="Write a message… (Enter to send, Shift+Enter for a new line)" :aria-invalid="!!err || draft.length > MAX_MSG" @keydown="onKey" />
            <div class="x-composer-foot">
              <span :class="{ over: draft.length > MAX_MSG }" aria-live="off">{{ draft.length }}/{{ MAX_MSG }}</span>
              <button type="submit" class="btn btn-navy btn-sm">Send ↗</button>
            </div>
            <p v-if="err" class="err" role="alert">{{ err }}</p>
          </form>
        </template>
        <div v-else class="x-empty" style="margin:auto">Select a conversation to start.</div>
      </div>
    </div>
    <p class="x-muted" style="font-size:12px;margin-top:10px">Messages are stored with your BahayHub account. Open conversations refresh automatically while this page is visible.</p>
  </div>
</template>
