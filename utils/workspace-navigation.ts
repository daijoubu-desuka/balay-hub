export type WorkspaceRole = 'agent' | 'admin'
export interface WorkspaceTab { id: string; label: string; badge?: number | string }
export interface WorkspaceNavGroup { label: string; tabs: WorkspaceTab[] }

const groupDefinitions: Record<WorkspaceRole, { label: string; ids: string[] }[]> = {
  agent: [
    { label: 'Workspace', ids: ['overview'] },
    { label: 'Clients', ids: ['messages', 'requests', 'appointments'] },
    { label: 'Sales', ids: ['deals', 'offers', 'listings', 'commission', 'analytics'] },
    { label: 'Account', ids: ['verification', 'profile'] }
  ],
  admin: [
    { label: 'Workspace', ids: ['overview'] },
    { label: 'Clients', ids: ['client-reqs', 'messages'] },
    { label: 'Operations', ids: ['agents', 'listing-review', 'appts-offers'] },
    { label: 'Sales', ids: ['payments', 'commission', 'analytics'] },
    { label: 'Account', ids: ['verification', 'profile', 'activity'] }
  ]
}

export const workspaceTabIcons: Record<string, string> = {
  overview: 'grid',
  messages: 'chat',
  requests: 'list',
  appointments: 'calendar',
  deals: 'cash',
  offers: 'cash',
  listings: 'home',
  commission: 'cash',
  analytics: 'building',
  verification: 'shield',
  profile: 'user',
  'client-reqs': 'list',
  agents: 'user',
  'listing-review': 'home',
  'appts-offers': 'calendar',
  payments: 'cash',
  activity: 'clock'
}

export function getWorkspaceNavGroups(role: WorkspaceRole, tabs: WorkspaceTab[]): WorkspaceNavGroup[] {
  return groupDefinitions[role]
    .map(group => ({
      label: group.label,
      tabs: group.ids.map(id => tabs.find(tab => tab.id === id)).filter((tab): tab is WorkspaceTab => !!tab)
    }))
    .filter(group => group.tabs.length > 0)
}
