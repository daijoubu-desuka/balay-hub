<script setup lang="ts">
useHead({
  title: 'Terms of Service | BahayHub',
  meta: [{ name: 'description', content: 'Terms for using BahayHub property listings and browser-based features.' }]
})

const sections = [
  {
    heading: 'Using BahayHub',
    paragraphs: [
      'BahayHub provides property information and browser-based tools for exploring real estate in Butuan City. Use the site lawfully and provide information only when you have permission to do so.',
      'Some accounts and records are demonstration data. Do not treat demo accounts, sample profiles, or seeded listings as real users, confirmed offers, or completed transactions.'
    ]
  },
  {
    heading: 'Verify information independently',
    paragraphs: [
      'Listings, prices, availability, property images, agent details, and verification status may be incomplete, illustrative, or out of date. Before making a decision, confirm the facts and review relevant documents directly with the owner, agent, or appropriate authority.'
    ]
  },
  {
    heading: 'Messages, requests, and uploads',
    paragraphs: [
      'In the current configuration, messages, saved properties, inquiries, viewing requests, account information, and verification submissions are stored in the browser on the device where they were entered. They are not delivered to other users or administrators on separate devices. Do not rely on these features as confirmed communications or submissions, and do not upload sensitive real-world documents.'
    ]
  },
  {
    heading: 'No professional or transaction services',
    paragraphs: [
      'BahayHub does not provide legal, tax, investment, financing, escrow, or title-verification services. No payment, offer, viewing, or transaction is confirmed solely by using this site. Arrange and verify any real-world transaction directly with the relevant parties and qualified professionals.'
    ]
  }
]
</script>

<template>
  <LegalDocument
    title="Terms of Service"
    last-updated="December 7, 2026"
    last-updated-date="2026-12-07"
    introduction="By using BahayHub, you agree to use its property information and browser-based features with the limitations described below."
    :sections="sections"
  />
</template>
