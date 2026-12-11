# BahayHub — Butuan City Real Estate

BahayHub is a Nuxt 3, Vue 3, and Pinia frontend connected to the BahayHub backend API.

## Getting started

```bash
npm install
npm run dev       # start the local app at http://localhost:3000
npm run build     # create a production build
npm run generate  # generate static files for hosting
npm run preview   # preview the production build
```

Use Node.js 20 or newer. The API defaults to `https://bahayhub-backend-zj5f.onrender.com/api`.
To use another deployment, set `NUXT_PUBLIC_API_BASE` to its `/api` base URL before building.

There are no frontend demo accounts. Use an account provisioned by the backend or register through
`/signup`. Agent accounts may require administrator approval before they can use agent features.

## Main routes

- Public: `/`, `/browse`, `/new-developments`, `/commercial`, `/for-rent`, `/property/:id`, `/agents`
- Account: `/login`, `/signup`, `/account`
- Workspaces: `/agent`, `/admin`, `/messages`

## Backend-backed features

- Account registration, login, session restore, profile editing, and password-change requests
- Property browsing, favorites, viewing appointments, and listing conversations
- Agent directory, public reviews, and agent/buyer verification workflows
- Notifications and user-specific messaging
- New-development projects, when the backend has published projects

The backend currently has no owner-submitted listing endpoint. Property creation is restricted to
agent/admin roles. Password reset requests do not send email; they ask an administrator to reset the
account. The API also has no client inquiry-routing, payment/commission, or sales-analytics endpoints;
those local-only demo workflows have been removed. Agent contact/license details are not part of the
public agent response, and the developments endpoint may return an empty list until projects are added.
Offers currently support an amount, free-form terms, and a deposit note only; structured lease dates,
move-in dates, and payment/deposit processing are not available. The offer response also omits the
property listing type, so an offer without a locally loaded listing is labeled generically.

## Project layout

- `pages/` — public routes and role workspaces
- `components/` — shared interface components
- `stores/` — Pinia state and API-backed data operations
- `composables/` — shared formatting, validation, and workflow helpers
- `plugins/` — client hydration, fonts, and motion
- `utils/api.ts` — API transport, authentication headers, response handling, and errors
- `assets/css/main.css` — design tokens, desktop styles, and responsive layouts

The API is the source of truth for accounts, listings, verification, appointments, messages, favorites,
reviews, and notifications. Access and refresh tokens are held in browser session storage for the active
browser session. Never use real credentials in a shared development environment.
