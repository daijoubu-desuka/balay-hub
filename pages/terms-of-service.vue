<script setup lang="ts">
useHead({
  title: 'Terms of Service | BahayHub',
  meta: [{ name: 'description', content: 'Terms for using BahayHub property listings and browser-based features.' }]
})

const sections = [
  {
    heading: 'Using BahayHub',
    paragraphs: [
      'BahayHub provides property information and online tools for exploring real estate in Butuan City. Use the site lawfully and provide information only when you have permission to do so.',
      'Features depend on backend availability and supported API operations. Owner-submitted property listings and payment processing are not currently available.'
    ]
  },
  {
    heading: 'Verify information independently',
    paragraphs: [
      'Listings, prices, availability, property images, agent details, and verification status may be incomplete or out of date. Before making a decision, confirm the facts and review relevant documents directly with the owner, agent, or appropriate authority.'
    ]
  },
  {
    heading: 'Messages, requests, and uploads',
    paragraphs: [
      'Account, message, favorite, appointment, review, and verification actions are sent to the configured backend when supported. A successful response confirms that the API accepted the request, but does not itself guarantee a viewing, transaction, offer, or other real-world outcome. Do not submit information you are not authorized to share.'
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
    introduction="By using BahayHub, you agree to use its property information and online features with the limitations described below."
    :sections="sections"
  />
</template>
