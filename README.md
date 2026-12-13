# BahayHub — Butuan City Real Estate

BahayHub is a real estate website for Butuan City built with **Nuxt 3**, **Vue 3**, and **Pinia**.
The frontend is connected to the BahayHub API for authentication, listings, profiles, and application data.

API documentation:
- https://bahayhub-backend-zj5f.onrender.com/api/docs

API base URL:
- https://bahayhub-backend-zj5f.onrender.com/api

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run generate   # static site (for Netlify / Vercel / GitHub Pages)
npm test           # focused frontend tests (Node 22.6+)
```

Node 20 or newer is supported for the app; `npm test` requires Node 22.6 or newer for native TypeScript stripping.
The validation workflow runs `npm test` and `npm run generate` with Node 22 on pushes and pull requests
targeting `main`. Browser end-to-end and Postman checks still require a separately configured test
environment and are not included in CI.

Set `NUXT_PUBLIC_API_BASE` to override the API base URL. The default is the BahayHub Render API URL above.
Use registered accounts through `/login` or `/signup`; demo accounts are no longer used.

## Pages

`/` Browse · `/new-developments` · `/commercial` · `/for-rent` · `/property/:id` · `/agents` · `/agent` · `/admin` · `/messages` · `/login` · `/signup` · `/account` (login required)

## Folder structure

```
app.vue                 root: splash screen, layout, toasts
layouts/                default (header + footer) and auth layouts
pages/                  file-based routes
components/             reusable UI (PropertyCard, SearchPanel, FilterSidebar, InquiryForm, ...)
stores/                 Pinia stores for users, properties, offers, payments, and client records
composables/            formatting, validation, and shared workflow helpers
middleware/auth.ts      protects /account
plugins/                client hydration, browser sync, fonts, and motion
utils/                  workspace navigation and image helpers
public/data/            static property listings (properties.json)
assets/css/main.css     design tokens + responsive styles
```

## Changing property photos

Photos are jpg links in `public/data/properties.json` (`images` array). Replace them with your own
photos (put files in `public/images/` and use `/images/name.jpg`). If an image fails to load, the card
shows a house icon instead of a broken image.

## Financing estimates

The browse page and sale-property detail pages include an affordability calculator. The illustrative
defaults are annual rates of 6.5% for Pag-IBIG, 8% for bank, and 12% for in-house financing, a 35%
gross-income payment cap, and the buyer-selected term. Maximum loan uses the standard fixed-rate
amortization formula; estimated maximum property price adds the buyer's available down payment.
The results show the payment, total monthly obligations, and debt-to-income ratio, with the assumptions
and arithmetic available in the interface. These rates are examples, not current lender quotes.

Financial inputs are held only in Pinia memory and cleared on logout; they are not written to URLs,
history, local storage, or session storage. "Save estimate" retains a snapshot only for the current
loaded application session. If a buyer explicitly consents to sharing, the estimate is included in the
authenticated inquiry for that sale listing, using the existing property-inquiry endpoint. It is stored
as an inquiry and routed to the listing team, not as a separate financing record. The current API
contract does not expose a dedicated financing-estimate endpoint. Estimates are informational only,
are not based on credit checks, and do not imply approval or legally binding financial advice.

## Reservation requests

Clients can request a reservation from an available property page and review or cancel requests in
`/account#reservations`. The frontend uses `POST /properties/:id/reservations`, `GET /reservations`,
and `PATCH /reservations/:id`; it does not collect or process reservation payments. Only an agent
confirmation changes the listing to reserved. Opening or refreshing the account reservation list
fetches server state, which also lets the API apply its lazy expiry behavior and return expired
requests. Duplicate pending requests are rejected by the API, and cancelling a pending request leaves
the listing available. An agent or admin confirmation changes the listing to reserved.

## Agent listing management

Verified agents can create listing drafts, edit their properties, select property types and amenities,
link new-development projects, submit drafts or requested revisions for admin review, and update
availability. Listings remain unpublished until approved. Agents can also unpublish their own listings.
The interface uses the authenticated property endpoints (`/properties`, `/properties/:id`,
`/properties/:id/submit`, `/properties/:id/status`, `/properties/:id/amenities`) and relies on the API
to enforce ownership and valid status transitions.

Listing photos are uploaded as multipart `file` fields and managed through the property image endpoints.
The UI validates JPG, PNG, and WebP file signatures and enforces the API's 5 MB per-photo and 15-photo
limits before upload. Captions, primary-photo selection, ordering, and removal are saved to the API;
failed requests are surfaced so partially completed uploads can be retried. API validation details are
shown alongside the relevant form fields. Server-side validation remains authoritative.

## Live notifications

The authenticated notification bell requests a short-lived, single-use ticket from `POST /events/ticket`
with the bearer token, then connects to `GET /events?ticket=...` using the ticket rather than putting an
access token in the URL. Notification events trigger a refresh from the existing `/notifications` API;
notifications remain server-backed across reloads, and IDs are merged to prevent duplicates. Individual
and all-read actions continue to use `/notifications/:id/read` and `/notifications/read-all`.

The client reconnects with a fresh ticket and bounded exponential retry delays. When the stream is not
connected, it falls back to notification polling every 15 seconds. The stream and fallback polling stop
on logout or when the bell component is destroyed. The server must authorize each stream ticket and
create recipient-scoped notifications for PRC certification submissions, agent approval/rejection and
verification changes, property/listing changes, payment changes, and messages/inquiries. Delivery
authorization and notification creation remain server responsibilities.

The backend implementation is not part of this Nuxt repository, so server-side notification creation,
recipient-isolation tests, and a dedicated financing-estimate persistence endpoint cannot be changed
here. Add those server tests and persistence support in the backend repository before treating these
flows as a complete backend feature.

## Notes

- Login, signup, token refresh, and logout use the BahayHub API. Access and refresh tokens are kept in
  `sessionStorage` and sent through API headers or request bodies; they are not added to URLs.
- Owner advertising requests are a browser-local demo because the API does not expose an owner-submission
  endpoint. They are explicitly marked as unsent and should not be treated as a live request workflow.
- Inter loads from Google Fonts.
