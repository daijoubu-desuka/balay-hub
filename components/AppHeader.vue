<script setup lang="ts">
import { getWorkspaceNavGroups, workspaceTabIcons } from '~/utils/workspace-navigation'

const auth = useAuthStore()
const props = usePropertyStore()
const ui = useUiStore()
const route = useRoute()

const menuOpen = ref(false)
const scrolled = ref(false)
const root = ref<HTMLElement | null>(null)
const authReady = ref(false)

const msgs = useMessageStore()
const face = useFace()
const unreadMsgs = computed(() => msgs.unread(auth.user))
const msgLink = computed(() => (auth.user?.role === 'client' ? '/messages' : `/${auth.user?.role}?tab=messages`))
const isWorkspaceRole = computed(() => auth.user?.role === 'agent' || auth.user?.role === 'admin')
const workspaceRole = computed(() => auth.user?.role === 'agent' || auth.user?.role === 'admin' ? auth.user.role : null)
const brandTo = computed(() => !authReady.value ? '/' : auth.user?.role === 'agent' ? '/agent' : auth.user?.role === 'admin' ? '/admin' : '/')
const brandLabel = computed(() => authReady.value && isWorkspaceRole.value ? 'BahayHub workspace' : 'BahayHub home')
const publicLinkIcons: Record<string, string> = {
  '/': 'home',
  '/browse': 'search',
  '/new-developments': 'building',
  '/commercial': 'building',
  '/for-rent': 'home',
  '/agents': 'user'
}

const links = [
  { to: '/', label: 'Home' },
  { to: '/browse', label: 'Browse' },
  { to: '/new-developments', label: 'New Developments' },
  { to: '/commercial', label: 'Commercial' },
  { to: '/for-rent', label: 'For Rent' },
  { to: '/agents', label: 'Find an Agent' }
]

const workspaceLinks = computed(() => [
  auth.user?.role === 'agent'
    ? { to: '/agent', label: 'Agent Workspace' }
    : { to: '/admin', label: 'Admin Workspace' }
])
const currentWorkspaceTabs = computed(() => route.path === brandTo.value ? ui.workspaceTabs : [])
const currentWorkspaceGroups = computed(() => workspaceRole.value ? getWorkspaceNavGroups(workspaceRole.value, currentWorkspaceTabs.value) : [])

function onScroll() { scrolled.value = window.scrollY > 8 }
function onDoc(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) menuOpen.value = false
}
function onDrawerClick(e: MouseEvent) {
  if ((e.target as HTMLElement).closest('a')) ui.mobileNav = false
}
function onKey(e: KeyboardEvent) { if (e.key === 'Escape') { menuOpen.value = false; ui.mobileNav = false } }

onMounted(() => {
  authReady.value = true
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('click', onDoc)
  document.addEventListener('keydown', onKey)
  onScroll()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('click', onDoc)
  document.removeEventListener('keydown', onKey)
  // header unmounts on layout change (e.g. to /login) before the route watcher can close the drawer
  ui.mobileNav = false
  document.body.style.overflow = ''
})
watch(() => route.fullPath, () => { menuOpen.value = false; ui.mobileNav = false; ui.filterDrawer = false })
watch(() => ui.mobileNav, v => { if (import.meta.client) document.body.style.overflow = v ? 'hidden' : '' })

function logout() {
  menuOpen.value = false
  ui.mobileNav = false
  ui.logoutConfirm = true
}
</script>

<template>
  <header class="header" :class="{ scrolled }">
    <div class="wrap header-in">
      <div class="brand">
        <NuxtLink :to="brandTo" :aria-label="brandLabel"><Logo :size="30" /></NuxtLink>
        <div class="loc-pill"><Icon name="pin" /><span>Butuan City, Agusan del Norte</span></div>
      </div>

      <ClientOnly>
        <nav class="nav" aria-label="Main">
          <NuxtLink v-for="l in links" :key="l.to" :to="l.to">{{ l.label }}</NuxtLink>
        </nav>
      </ClientOnly>

      <div class="head-actions" ref="root">
        <ClientOnly>
          <template v-if="!isWorkspaceRole">
            <NuxtLink class="icon-btn" :to="auth.isLoggedIn ? '/account#saved' : '/login'" aria-label="Saved properties">
              <Icon name="heart" /><span v-if="props.saved.length" class="badge-dot">{{ props.saved.length }}</span>
            </NuxtLink>
            <NuxtLink v-if="!auth.isLoggedIn" class="icon-btn" to="/login" aria-label="Inquiries"><Icon name="bell" /></NuxtLink>
          </template>
          <NotificationBell v-if="auth.user" />

          <div class="acct">
            <button class="acct-btn" :aria-expanded="menuOpen" aria-haspopup="menu" @click.stop="menuOpen = !menuOpen">
              <span class="avatar" aria-hidden="true">
                <img v-if="auth.user && face(auth.user.id)" :src="face(auth.user.id)" alt="" class="x-ava-img" /><template v-else-if="auth.user">{{ auth.initials }}</template><Icon v-else name="user" />
              </span>
              <span class="acct-txt">
                <template v-if="auth.user"><b>{{ auth.user.name }}</b><small>{{ auth.user.role }} account</small></template>
                <template v-else><b>Login or Sign up</b><small>Welcome to BahayHub</small></template>
              </span>
              <Icon class="chev" name="chevron" />
            </button>
            <Transition name="pop">
              <div v-if="menuOpen" class="menu" role="menu">
                <template v-if="auth.user">
                  <div class="menu-head"><b>{{ auth.user.name }}</b>{{ auth.user.email }}</div>
                  <hr v-if="!isWorkspaceRole" />
                  <NuxtLink v-if="!isWorkspaceRole" to="/account" role="menuitem"><Icon name="user" /> My account</NuxtLink>
                  <NuxtLink v-if="!isWorkspaceRole" to="/account#saved" role="menuitem"><Icon name="heart" /> Saved homes</NuxtLink>
                  <NuxtLink v-if="!isWorkspaceRole" :to="msgLink" role="menuitem"><Icon name="mail" /> Messages<span v-if="unreadMsgs" class="ws-tab-badge" style="margin-left:auto">{{ unreadMsgs }}</span></NuxtLink>
                  <hr />
                  <button role="menuitem" @click="logout"><Icon name="logout" /> Log out</button>
                </template>
                <template v-else>
                  <NuxtLink to="/login" role="menuitem"><Icon name="user" /> Log in</NuxtLink>
                  <NuxtLink to="/signup" role="menuitem"><Icon name="check" /> Sign up</NuxtLink>
                  <hr />
                  <div class="menu-head">Log in as a client, agent, or admin.</div>
                </template>
              </div>
            </Transition>
          </div>
        </ClientOnly>
        <button class="icon-btn burger" aria-label="Open navigation menu" :aria-expanded="ui.mobileNav" aria-controls="site-navigation-drawer" @click="ui.mobileNav = true"><Icon name="menu" /></button>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="fade"><div v-if="ui.mobileNav" class="drawer-mask" @click="ui.mobileNav = false" /></Transition>
      <Transition name="slide">
        <aside v-if="ui.mobileNav" id="site-navigation-drawer" class="drawer" :class="{ 'drawer-workspace': isWorkspaceRole }" aria-label="Menu" @click="onDrawerClick">
          <div class="d-top">
            <Logo :size="26" :light="isWorkspaceRole" />
            <button class="icon-btn" aria-label="Close menu" @click="ui.mobileNav = false"><Icon name="close" /></button>
          </div>
          <template v-if="!isWorkspaceRole">
            <NuxtLink v-for="l in links" :key="l.to" :to="l.to">{{ l.label }}</NuxtLink>
          </template>
          <template v-else>
            <template v-if="currentWorkspaceTabs.length">
              <div class="drawer-workspace-location"><Icon name="pin" /> Butuan City</div>
              <section v-for="group in currentWorkspaceGroups" :key="group.label" class="drawer-workspace-group">
                <p class="drawer-section-title">{{ group.label }}</p>
                <NuxtLink
                  v-for="tab in group.tabs"
                  :key="tab.id"
                  class="workspace-nav-link"
                  :class="{ 'workspace-nav-active': tab.id === ui.workspaceActiveTab }"
                  :to="{ path: brandTo, query: { tab: tab.id } }"
                  :aria-current="tab.id === ui.workspaceActiveTab ? 'page' : undefined"
                >
                  <Icon :name="workspaceTabIcons[tab.id] || 'grid'" />
                  <span>{{ tab.label }}</span>
                  <span v-if="tab.badge" class="workspace-nav-badge">{{ tab.badge }}</span>
                </NuxtLink>
              </section>
            </template>
            <NuxtLink v-else v-for="l in workspaceLinks" :key="l.to" :to="l.to">{{ l.label }}</NuxtLink>
            <section class="drawer-workspace-group">
              <p class="drawer-section-title">Explore</p>
              <NuxtLink v-for="l in links" :key="l.to" class="workspace-nav-link" :to="l.to">
                <Icon :name="publicLinkIcons[l.to] || 'grid'" />
                <span>{{ l.label }}</span>
              </NuxtLink>
            </section>
          </template>
          <hr style="border:0;border-top:1px solid var(--line);width:100%;margin:8px 0" />
          <template v-if="auth.user">
            <div class="menu-head" style="padding:4px 14px;color:var(--muted);font-size:12px"><b style="color:var(--ink);display:block;font-size:14px">{{ auth.user.name }}</b>{{ auth.user.role }} account</div>
            <NuxtLink v-if="!isWorkspaceRole" to="/account"><Icon name="user" /> My account</NuxtLink>
            <NuxtLink v-if="!isWorkspaceRole" to="/account#saved"><Icon name="heart" /> Saved homes ({{ props.saved.length }})</NuxtLink>
            <NuxtLink v-if="!isWorkspaceRole" :to="msgLink"><Icon name="mail" /> Messages<template v-if="unreadMsgs"> ({{ unreadMsgs }} unread)</template></NuxtLink>
            <button class="d-btn" @click="logout"><Icon name="logout" /> Log out</button>
          </template>
          <template v-else>
            <NuxtLink class="btn btn-navy btn-lg" to="/login" style="color:#fff;justify-content:center">Log in</NuxtLink>
            <NuxtLink class="btn btn-ghost btn-lg" to="/signup" style="justify-content:center">Sign up</NuxtLink>
          </template>
        </aside>
      </Transition>
    </Teleport>
  </header>
</template>
