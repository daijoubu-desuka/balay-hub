const OWNER_LISTINGS_KEY = 'bahayhub_owner_listings'
const SERVER_STATE_KEYS = [
  'bahayhub_payments',
  'bahayhub_offers',
  'bahayhub_notifications',
  'bahayhub_credentials',
  'bahayhub_idchecks',
  'bahayhub_profiles',
  'bahayhub_reviews',
  'bahayhub_messages',
  'bahayhub_requests',
  'bahayhub_live'
]

export default defineNuxtPlugin(() => {
  const ownerListings = useOwnerListingStore()

  for (const key of SERVER_STATE_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch (error) {
      console.error(`Could not clear stale client-side API data (${key}).`, error)
    }
  }

  try {
    const raw = localStorage.getItem(OWNER_LISTINGS_KEY)
    if (raw) ownerListings.$patch({ items: JSON.parse(raw) })
  } catch (error) {
    console.error('Browser-only owner submissions could not be restored.', error)
  }
  ownerListings.normalizePhotos()

  const stop = watch(() => ownerListings.items, items => {
    try {
      localStorage.setItem(OWNER_LISTINGS_KEY, JSON.stringify(items))
    } catch (error) {
      console.error('Browser-only owner submissions could not be saved.', error)
    }
  }, { deep: true })

  const onStorage = (event: StorageEvent) => {
    if (event.key !== OWNER_LISTINGS_KEY) return
    try {
      ownerListings.$patch({ items: event.newValue ? JSON.parse(event.newValue) : [] })
      ownerListings.normalizePhotos()
    } catch (error) {
      console.error('Browser-only owner submissions could not be synchronized.', error)
    }
  }
  window.addEventListener('storage', onStorage)

  import.meta.hot?.dispose(() => {
    stop()
    window.removeEventListener('storage', onStorage)
  })
})
