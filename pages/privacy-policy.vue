<script setup lang="ts">
useHead({
  title: 'Privacy Policy | BahayHub',
  meta: [{ name: 'description', content: 'How BahayHub handles account, inquiry, message, and verification information.' }]
})

const sections = [
  {
    heading: 'Information entered on the site',
    paragraphs: ['Depending on the features you use, information you submit is sent to the BahayHub API service and may include:'],
    bullets: [
      'Account name, email address, role, phone number, and authentication/session information.',
      'Profile details, saved properties, inquiries, messages, reviews, and notifications.',
      'Identity-check and agent-verification details, which may include phone numbers, ID details, PRC license information, TIN, and uploaded evidence files.'
    ]
  },
  {
    heading: 'How information is handled',
    paragraphs: [
      'Account and application records are handled by the BahayHub API service hosted at bahayhub-backend-zj5f.onrender.com. Authenticated requests use a session token kept in sessionStorage in your browser. Logging out removes the local session but does not delete records already submitted to the service.',
      'Owner property submissions are currently stored in this browser only and are not synchronized to the API. Do not treat those submissions as received by an agent or administrator on another device.'
    ]
  },
  {
    heading: 'Third-party content',
    paragraphs: [
      'The site may load fonts, property and profile images, or map content from Google Fonts, Unsplash, and OpenStreetMap. When your browser requests those resources, the relevant provider may receive technical connection information such as your IP address and browser details. The API is hosted by Render. These providers handle information under their own privacy policies.'
    ]
  },
  {
    heading: 'Your choices and sensitive information',
    paragraphs: [
      'You can clear BahayHub site data through your browser settings to remove the local session and browser-only owner submissions. This does not delete account, message, inquiry, offer, or verification records already submitted to the API.',
      'Identity and professional verification documents are uploaded for authorized review. Submit only information you are required and willing to provide. Contact the BahayHub service operator for questions about access, correction, or deletion of server-held records.'
    ]
  }
]
</script>

<template>
  <LegalDocument
    title="Privacy Policy"
    last-updated="December 7, 2026"
    last-updated-date="2026-12-07"
    introduction="This policy describes how information is handled by the BahayHub site and its connected API service."
    :sections="sections"
  />
</template>
