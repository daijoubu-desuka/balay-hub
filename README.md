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
```

Node 20 or newer is recommended.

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

## Notes

- Login and signup are a mock for the midterm. Passwords are hashed with SHA-256 in the browser, which is
  not real security. Real authentication comes with the backend in the final.
- Inter loads from Google Fonts.
