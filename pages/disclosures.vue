<script setup lang="ts">
useHead({
  title: 'Disclosures | BahayHub',
  meta: [{ name: 'description', content: 'Important information about property listings, agent verification, and BahayHub features.' }]
})

const sections = [
  {
    heading: 'Property information',
    paragraphs: [
      'Listing details, prices, availability, locations, and images may be incomplete, illustrative, or out of date. A listing is not proof of ownership, authority to sell or lease, zoning, title status, or legal availability. Verify all details and documents independently before acting.'
    ]
  },
  {
    heading: 'Agent verification',
    paragraphs: [
      'A verification status shown on BahayHub reflects the status recorded in the site. It is not a guarantee of current license validity, identity, conduct, or authority. Confirm professional credentials with the appropriate regulator and verify an agent’s authority for each property.'
    ]
  },
  {
    heading: 'Site features and data',
    paragraphs: [
      'BahayHub uses its API service for account authentication, messages, saved properties, inquiries, appointments, offers, and verification submissions. These records may be visible to the account holder and authorized participants or administrators. Owner property-submission forms are currently browser-only and are not sent to the API or published. A submitted request or offer is not itself a completed transaction or proof of property ownership.'
    ]
  },
  {
    heading: 'No professional or financial services',
    paragraphs: [
      'BahayHub does not hold funds or provide escrow, brokerage, legal, tax, financial, or investment advice. The site does not verify property titles or guarantee a transaction. Consult qualified professionals and the relevant authorities before making decisions.'
    ]
  }
]
</script>

<template>
  <LegalDocument
    title="Disclosures"
    last-updated="December 7, 2026"
    last-updated-date="2026-12-07"
    introduction="Please review these limitations before relying on information or actions presented on BahayHub."
    :sections="sections"
  />
</template>
