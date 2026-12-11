// Open a server-backed conversation about a listing.
export function useMessageAgent() {
  const auth = useAuthStore()
  const msgs = useMessageStore()
  const ui = useUiStore()
  const router = useRouter()
  const route = useRoute()
  return async (prop?: { id: string; title: string } | null, target?: { id: string; name: string; role: 'agent' | 'admin' }) => {
    const u = auth.user
    if (!u) {
      ui.toast('Please log in to message an agent.')
      return router.push({ path: '/login', query: { redirect: route.fullPath } })
    }
    if (u.role === 'client' && !useIdCheckStore().isVerified(u.id)) {
      ui.toast('Verify your identity first to message agents. See My account.', 'error')
      return router.push('/account')
    }
    if (!target) {
      ui.toast('The assigned agent could not be found.', 'error')
      return
    }
    try {
      const id = await msgs.open(
        { id: u.id, name: u.name, role: u.role },
        target,
        auth.accessToken,
        prop ?? undefined
      )
      router.push({ path: '/messages', query: { t: id } })
    } catch (error) {
      ui.toast(error instanceof Error ? error.message : 'The conversation could not be opened.', 'error')
    }
  }
}
