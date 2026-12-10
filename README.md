# BahayHub — Butuan City Real Estate

Frontend-only real estate platform for Butuan City, built with **Nuxt 3**, **Vue 3** and **Pinia**. The app
has client, agent and admin workspaces, property browsing, owner listing submissions, and demo sales and
verification workflows. It has no backend: demo records and workflow state are stored in the browser, so
they are not securely shared between devices or different browsers.

## Getting started

```bash
npm install
npm run dev       # start the local app at http://localhost:3000
npm run build     # create a production build
npm run generate  # generate static files for hosting
npm run preview   # preview the production build
```

Use Node.js 20 or newer.

## Demo sign-in accounts

| Role | Email | Password |
|---|---|---|
| Client — Maria Santos | `client@bahayhub.test` | `client123` |
| Agent — Daniel Bantillo | `daniel@bahayhub.test` | `daniel123` |
| Agent — John Mark Lugsanay | `johnmark@bahayhub.test` | `johnmark123` |
| Agent — Ace Nathaniel Magbanua | `ace@bahayhub.test` | `ace123` |
| Admin — Anthony Adlawon | `admin@bahayhub.test` | `admin123` |

You can register a client or agent account at `/signup`. Agent listing publication requires a verified
demo PRC credential.

## Main routes

- Public: `/`, `/new-developments`, `/commercial`, `/for-rent`, `/property/:id`, `/agents`
- Account: `/login`, `/signup`, `/account`
- Workspaces: `/agent`, `/admin`, `/messages`

## Owner listing review and publication

1. A client submits an owner listing for admin review.
2. The admin reviews it and approves it for agent follow-up.
3. The admin assigns a verified agent. The assigned agent receives an in-app notification and sees the
   listing as a draft in the Listings workspace.
4. The agent reviews the draft and publishes it when ready. Published owner listings then appear in public
   property browsing. The owner can follow the submission status from `/account`.

Notifications and listing changes persist in browser storage and synchronize across tabs on the same origin.
This is a demo workflow, not a server-backed notification or listing service.

## Project layout

- `pages/` — file-based public routes and role workspaces
- `components/` — shared interface components
- `stores/` — Pinia state for listings, accounts, requests, messages, payments and notifications
- `composables/` — shared formatting, validation and workflow helpers
- `plugins/` — client hydration, browser storage synchronization, fonts and motion
- `public/data/properties.json` — bundled public listing data
- `assets/css/main.css` — design tokens, desktop styles and responsive layouts

## Changing property photos

Public listing photos are URLs in the `images` arrays in `public/data/properties.json`. To use local
images, add them under `public/images/` and reference them as `/images/name.jpg`. Owner-submitted photos
in this demo remain in browser storage; they are not uploaded to a server.

## Demo limitations

- Authentication and permissions are simulated in the frontend. Browser-side password hashing is not
  production security; do not use real credentials or sensitive personal documents.
- Owner listings, notifications and other workflow data use local browser storage. Clearing site data
  removes them, and data does not sync across devices.
- Inter is loaded from Google Fonts; a system sans-serif fallback is configured.
