<script setup lang="ts">
useHead({
  title: 'Terms of Service | BahayHub',
  meta: [{ name: 'description', content: 'Terms for using BahayHub property listings and connected account features.' }]
})

const sections = [
  {
    heading: 'Using BahayHub',
    paragraphs: [
      'BahayHub provides property information and connected account tools for exploring real estate in Butuan City. Use the site lawfully and provide information only when you have permission to do so.',
      'Some owner-submission features are browser-only and are not sent to the API. Do not treat those submissions, listing inquiries, or offers as completed transactions or guarantees.'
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
      'Messages, saved properties, inquiries, appointments, offers, account information, and verification submissions are sent to the BahayHub API service and may be visible to authorized participants and administrators. Owner property submissions are browser-only and are not sent to the service. Do not upload documents unless they are required for the verification feature.'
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
    introduction="By using BahayHub, you agree to use its property information and connected account features with the limitations described below."
    :sections="sections"
  />
</template>
