export default defineNuxtPlugin(async () => {
  const auth = useAuthStore()
  const props = usePropertyStore()
  await auth.hydrate()
  if (auth.accessToken && auth.user?.role === 'client') {
    try {
      await props.loadFavorites(auth.accessToken)
    } catch (error) {
      props.error = error instanceof Error ? error.message : 'Saved properties could not be loaded.'
    }
  }
})
