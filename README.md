# KuraAni

KuraAni is an anime tracker and release calendar powered by the AniList API. It is built as a mobile-first web application with a dark-indigo glassmorphic interface and packaged for Android with Capacitor.

The app works without an account for browsing, list management, progress tracking, and reminders. Connecting an AniList account enables profile statistics and two-way watchlist synchronization.

## Interface

| Discover | Schedule |
| --- | --- |
| ![Discover screen](docs/screenshots/discover.jpg) | ![Schedule screen with reminders and time picker](docs/screenshots/schedule.jpg) |
| Search, category filters, seasonal spotlight, trending grid, upcoming preview, and genre browsing. | Week strip, month calendar, glassmorphic time picker, AM/PM switch, and reminder list. |

| Upcoming Releases | Anime Detail |
| --- | --- |
| ![Upcoming releases screen](docs/screenshots/upcoming.jpg) | ![Anime detail screen](docs/screenshots/detail.jpg) |
| Dynamic season and year filters with release countdowns and one-tap reminders. | Cover artwork, score, metadata, list status control, episode logging, reminders, and sharing. |

## Features

- Real AniList GraphQL data for discovery, titles, airing schedules, and releases.
- Personal list with status tabs (watching, plan to watch, completed, on hold, dropped), progress tracking, search, and sorting.
- Premiere and weekly reminders stored on device, with local notification delivery on Android.
- Guest mode backed by local storage, plus optional AniList OAuth sign-in (implicit grant) for profile stats and list sync.
- Skeleton loading states with shimmer-to-content handoff, directional bottom navigation pill glide, and an aqua-stretch toggle knob.
- Responsive mobile shell with safe-area support and reduced-motion handling.

## Tech Stack

- **Frontend:** Vanilla JavaScript (ES modules), Vite 7, Tailwind CSS via CDN with custom design tokens.
- **Data:** AniList GraphQL API (`https://graphql.anilist.co`).
- **Android:** Capacitor 9 (`@capacitor/android`, `@capacitor/app`, `@capacitor/local-notifications`, `@capacitor/splash-screen`).
- **Build hardening:** `bla-agents` post-build step on the `dist/` output.

## Getting Started

Requirements: Node.js 18 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run preview  # preview the production build
```

The development and preview ports are pinned to `5173` to match the registered OAuth callback URI.

## Configuration

Copy `.env.example` to `.env` and fill in the values for your AniList application:

| Variable | Description |
| --- | --- |
| `VITE_ANILIST_CLIENT_ID` | Public AniList OAuth client ID. |
| `VITE_ANILIST_REDIRECT_URI` | OAuth callback URL. Register `http://localhost:5173/auth/callback` for web development and `kuraani://auth/callback` for the Android app. |

Notes:

- The app uses the OAuth implicit grant (`response_type=token`); no client secret exists in the project. Never add one to `.env`.
- `.env`, keystores, and local SDK configuration are listed in `.gitignore` and must not be committed.
- The Android build uses `kuraani://auth/callback` automatically when running natively.

## Routes

| Route | Purpose |
| --- | --- |
| `/` and `/discover` | Search, category filters, seasonal spotlight, trending grid, upcoming preview, genres |
| `/my-list` | Status tabs, anime and movie filters, search, sorting, progress +1 |
| `/anime/:id` | Metadata, status control, episode +1, reminder, share |
| `/upcoming` | Season and year chips, release banners with real dates and countdowns, reminders |
| `/schedule` | Week strip, month calendar, time picker, reminder management |
| `/profile` | Guest prompt or connected AniList profile, donut statistics, profile link |
| `/auth/callback` | OAuth token handoff and redirect to `/profile` |

All routes support refresh on dev and static hosts (`public/_redirects` included for Netlify-style rewrites).

## Architecture

```
src/api/anilist.js   GraphQL client, queries and mutations, in-memory cache
src/auth.js          OAuth authorize URL and callback token parsing
src/lib.js           Formatting, seasons, date helpers, escaping
src/store.js         State, localStorage persistence, list and reminder actions, AniList sync
src/ui.js            Shell, headers, dock, cards, states, toast, share, skeleton handoff
src/main.js          Router, link delegation, reminder notifier
src/nav-pill.js      Sliding bottom navigation indicator
src/notifications.js Local notification permission and scheduling
src/pages/*.js       Discover, My List, Detail, Upcoming, Profile, Schedule, Callback, 404
```

Data handling:

- One GraphQL client handles requests, five-minute memory caching, in-flight deduplication, and 429 back-off.
- The AniList media ID is the single identity for list entries, reminders, and URLs.
- Guest data and the OAuth token live in `localStorage`; clearing site data removes them.
- Reminders are device-local; duplicate prevention applies per anime and reminder mode.

## Android Build

The project is configured for Capacitor with `webDir` set to `dist`.

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleRelease        # Windows: gradlew.bat assembleRelease
```

The release output is generated at `android/app/build/outputs/apk/release/`. Prebuilt APKs are published under Releases / the project root (`released apk for github.apk`).

## Security

- No client secrets are stored in the repository or bundled in the app.
- OAuth access tokens are sent only to `https://graphql.anilist.co` and are never logged.
- API keys live in `.env`, which is ignored by Git. Use `.env.example` as the template for new checkouts.

## Limits

- Tailwind CSS is loaded from the Play CDN to preserve the design tokens; vendor a compiled stylesheet for stricter production setups.
- Browser notifications are delivered only while the app is open; Android builds use local notifications.
- Dates without a known day default to the first of the month for scheduling, and the UI shows "Time TBA" when AniList provides no airing time.
- Login system still doesn't work. I will try to fix this as soon as ppossible.
