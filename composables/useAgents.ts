export const agentSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function useAgents() {
  const directory = useAgentDirectoryStore()
  const props = usePropertyStore()

  return computed(() => {
    return directory.items.map(agent => {
      const id = String(agent.id)
      const listings = props.items.filter(property => property.agent.id === id)
      return {
        name: agent.name,
        slug: agent.slug || agentSlug(agent.name),
        id,
        photoUrl: agent.photoUrl,
        accountId: id,
        verified: agent.prcVerified,
        status: agent.prcVerified ? 'Verified' : 'Not verified',
        licenseType: agent.licenseType,
        years: agent.yearsExperience,
        areas: agent.areasServed,
        listings,
        closed: agent.closedDeals,
        rating: agent.rating,
        reviewCount: agent.reviewCount,
        title: agent.title,
        about: agent.about
      }
    }).sort((a, b) => Number(b.verified) - Number(a.verified) || b.rating - a.rating || b.listings.length - a.listings.length)
  })
}
