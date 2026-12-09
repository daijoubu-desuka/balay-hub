<script setup lang="ts">
import { getWorkspaceNavGroups, workspaceTabIcons, type WorkspaceRole, type WorkspaceTab } from '~/utils/workspace-navigation'

const props = defineProps<{
  role: WorkspaceRole
  tabs: WorkspaceTab[]
  activeTab: string
}>()
const emit = defineEmits<{ select: [id: string] }>()
const groups = computed(() => getWorkspaceNavGroups(props.role, props.tabs))
</script>

<template>
  <aside class="workspace-sidebar">
    <div class="workspace-sidebar-brand">
      <Logo :size="28" light />
      <span>{{ role === 'agent' ? 'Agent workspace' : 'Admin workspace' }}</span>
    </div>
    <div class="workspace-sidebar-location"><Icon name="pin" /> Butuan City</div>
    <nav class="workspace-sidebar-nav" :aria-label="`${role} workspace`">
      <section v-for="group in groups" :key="group.label" class="workspace-sidebar-group">
        <p>{{ group.label }}</p>
        <button
          v-for="tab in group.tabs"
          :key="tab.id"
          type="button"
          class="workspace-sidebar-link"
          :class="{ active: activeTab === tab.id }"
          :aria-current="activeTab === tab.id ? 'page' : undefined"
          @click="emit('select', tab.id)"
        >
          <Icon :name="workspaceTabIcons[tab.id] || 'grid'" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.badge" class="workspace-sidebar-badge">{{ tab.badge }}</span>
        </button>
      </section>
    </nav>
  </aside>
</template>

<style>
.workspace-sidebar {
  position: sticky;
  top: var(--header-h);
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: 224px;
  height: calc(100vh - var(--header-h));
  overflow-y: auto;
  padding: 18px 12px;
  color: #fff;
  background: linear-gradient(180deg, #0b2a4a 0%, #09233f 100%);
}
.workspace-sidebar-brand { display: grid; gap: 7px; padding: 4px 10px 14px; border-bottom: 1px solid rgba(255,255,255,.1); }
.workspace-sidebar-brand > span { color: rgba(255,255,255,.55); font-size: 10px; font-weight: 700; letter-spacing: .13em; text-transform: uppercase; }
.workspace-sidebar-brand > span:not(.logo)::before { display: inline-block; width: 14px; height: 2px; margin: 0 6px 3px 0; background: #e8601c; content: ''; }
.workspace-sidebar-location {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  color: rgba(255,255,255,.78);
  background: rgba(255,255,255,.07);
  border: 1px solid rgba(255,255,255,.09);
  border-radius: 9px;
  font-size: 12px;
}
.workspace-sidebar-location .icon { width: 15px; height: 15px; color: #f0a343; }
.workspace-sidebar-nav { display: grid; align-content: start; gap: 19px; }
.workspace-sidebar-group { display: grid; gap: 3px; }
.workspace-sidebar-group > p { margin: 0 8px 5px; color: rgba(255,255,255,.43); font-size: 9px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
.workspace-sidebar-link {
  display: grid;
  grid-template-columns: 17px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 36px;
  padding: 0 9px;
  border: 0;
  border-radius: 7px;
  color: rgba(255,255,255,.76);
  background: transparent;
  text-align: left;
  font: 500 12px var(--font-body);
  cursor: pointer;
  transition: background-color .15s, color .15s;
}
.workspace-sidebar-link > .icon { width: 15px; height: 15px; }
.workspace-sidebar-link:hover { color: #fff; background: rgba(255,255,255,.09); }
.workspace-sidebar-link.active { color: #fff; background: rgba(255,255,255,.1); box-shadow: inset 3px 0 0 #e8601c; font-weight: 700; }
.workspace-sidebar-link.active > .icon { color: #ffae79; }
.workspace-sidebar-link:focus-visible { outline: 2px solid #ffae79; outline-offset: 2px; }
.workspace-sidebar-badge { min-width: 17px; padding: 2px 5px; border-radius: 999px; color: #fff; background: #b5400f; text-align: center; font-size: 10px; font-weight: 700; }
@media (min-width: 961px) {
  .workspace-sidebar-brand > span { font-size: 12px; }
  .workspace-sidebar-location { font-size: 14px; }
  .workspace-sidebar-group > p { font-size: 11px; }
  .workspace-sidebar-link { min-height: 40px; font-size: 14px; }
  .workspace-sidebar-link > .icon { width: 17px; height: 17px; }
  .workspace-sidebar-badge { min-width: 19px; font-size: 12px; }
}
@media (max-width: 960px) { .workspace-sidebar { display: none; } }
</style>
