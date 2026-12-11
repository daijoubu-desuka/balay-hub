<script setup lang="ts">
useHead({
  title: 'Privacy Policy | BahayHub',
  meta: [{ name: 'description', content: 'How BahayHub handles account, inquiry, message, and verification information.' }]
})

const sections = [
  {
    heading: 'Information entered on the site',
    paragraphs: ['Depending on the features you use, BahayHub may store information you enter, including:'],
    bullets: [
      'Account name, email address, role, and password hash.',
      'Profile details, saved properties, inquiries, messages, reviews, and notifications.',
      'Identity-check and agent-verification details, which may include phone numbers, ID details, PRC license information, TIN, and uploaded evidence files.'
    ]
  },
  {
    heading: 'Where information is stored',
    paragraphs: [
      'The current site stores this information in your browser on your device, using browser storage such as localStorage, sessionStorage, and IndexedDB. It is not synchronized to a BahayHub server. A session is kept for the current browser session; other saved information may remain until you clear the site data in your browser.',
      'Because data stays in the browser, it is not automatically available to an agent or administrator using another device or browser. Anyone with access to your device and browser profile may be able to access locally stored information.'
    ]
  },
  {
    heading: 'Third-party content',
    paragraphs: [
      'The site may load fonts, property and profile images, or map content from Google Fonts, Unsplash, Random User, and OpenStreetMap. When your browser requests those resources, the relevant provider may receive technical connection information such as your IP address and browser details. The site host may also process standard request data to deliver the pages. These providers handle information under their own privacy policies.'
    ]
  },
  {
    heading: 'Your choices and sensitive information',
    paragraphs: [
      'You can clear BahayHub site data through your browser settings. This may remove saved accounts, messages, inquiries, preferences, and uploaded evidence from this device. Logging out ends your current session but does not remove all locally saved information.',
      'Browser storage is not a secure document-submission service. Do not enter real identity, tax, or professional-license information unless you understand that it remains on this device and is not securely submitted for remote review.'
    ]
  }
]
</script>

<template>
  <LegalDocument
    title="Privacy Policy"
    last-updated="December 7, 2026"
    last-updated-date="2026-12-07"
    introduction="This policy describes how information is handled by the BahayHub site in its current configuration."
    :sections="sections"
  />
</template>
