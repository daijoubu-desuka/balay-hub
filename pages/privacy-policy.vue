<script setup lang="ts">
useHead({
  title: 'Privacy Policy | BahayHub',
  meta: [{ name: 'description', content: 'How BahayHub handles account, inquiry, message, and verification information.' }]
})

const sections = [
  {
    heading: 'Information entered on the site',
    paragraphs: ['Depending on the features you use, the BahayHub backend may receive and store information you enter, including:'],
    bullets: [
      'Account name, email address, role, and password hash.',
      'Profile details, saved properties, viewing appointments, messages, reviews, and notifications.',
      'Identity-check and agent-verification details, which may include phone numbers, ID details, professional-license information, and uploaded evidence files.'
    ]
  },
  {
    heading: 'Where information is processed',
    paragraphs: [
      'Account and workflow data is sent to the configured BahayHub API. The frontend keeps authentication tokens in browser session storage for the active browser session. The API deployment controls server-side storage, retention, access, and backups; consult its operator for those details.',
      'Some features may not be available because the backend does not expose a matching operation. For example, client owner-submitted property listings are not currently supported.'
    ]
  },
  {
    heading: 'Third-party content',
    paragraphs: [
      'The site may load fonts, property images, or map content from Google Fonts, Unsplash, and OpenStreetMap. When your browser requests those resources, the relevant provider may receive technical connection information such as your IP address and browser details. These providers handle information under their own privacy policies.'
    ]
  },
  {
    heading: 'Your choices and sensitive information',
    paragraphs: [
      'Logging out ends the current browser session. Clearing browser site data removes locally held session tokens but does not delete information already submitted to the backend.',
      'Identity and professional-verification documents are sensitive. Submit them only when required and only if you trust the backend operator and its data-handling practices.'
    ]
  }
]
</script>

<template>
  <LegalDocument
    title="Privacy Policy"
    last-updated="December 7, 2026"
    last-updated-date="2026-12-07"
    introduction="This policy describes how information is handled by the BahayHub frontend and its configured backend API."
    :sections="sections"
  />
</template>
