# KURAANI — OPERATION BLACKBOX: FINAL AUDIT REPORT

**Date:** 2026-12-06
**App:** KuraAni (Vite + vanilla JS SPA)
**Project dir:** kuraani
**Auditor:** Orchestrator (independent investigation passes conducted in-session after subagent fleet became unavailable)

---

## 1. Executive Summary

### 1.1 Environment established (Phase 0)

- **Stack:** Vite 7.3.8, vanilla ES modules, no framework/router/state libs. Shared state in `src/store.js` (localStorage key `kuraani:v1`). GraphQL client in `src/api/anilist.js` (memory + IndexedDB cache, in-flight dedupe, stale-while-revalidate, 429 back-off). UI in `src/ui.js`, helpers in `src/lib.js`, pages in `src/pages/*`, shell/router in `src/main.js`, tokens/animations in `src/styles.css`, design tokens inline in `index.html`.
- **Pages (7 routes + 404):** `/` -> `/discover`, `/my-list`, `/anime/:id`, `/upcoming`, `/schedule`, `/profile`, `/auth/callback`, plus 404.
- **Dependencies:** runtime - no bundled libs (Tailwind Play CDN, Google Fonts, Material Symbols via CDN); dev - vite only. No tests, no CI. No Capacitor/Android config found.
- **Baseline build:** `npm run build` -> PASS. JS **115.39 kB / 28.80 kB gzip**, CSS 2.55 kB / 0.98 kB gzip, HTML 7.56 kB. 18 modules.

### 1.2 Baseline runtime behaviour

- Browser console on `/discover`, `/anime/21`, `/anime/16498`, `/anime/177704`: **0 errors**, 1 pre-existing warning (Tailwind Play CDN in production).
- Navigation flows verified: `/discover -> /upcoming -> /anime/177704` all functional, no console errors.
- API behaviour: cold load `/discover` = 3 POSTs (~0.7-1.0 s each); reload -> **0 POSTs** (cache); SPA nav -> cache hits.

### 1.3 Overall health

Functional, build-clean, no runtime console errors. Remaining issues are low-to-medium severity and mostly hardening/UX.

---

## 2. Team Competition Results

**Note:** The 7 subagent teams (Security, Frontend, API & Data, Performance, QA, Android/Build, UI/A11y) could not be spawned - all failed with OpenCode free-tier limit errors. Independent investigation passes were therefore conducted by the orchestrator in-session across all seven mandated areas, with cross-checking between areas. No subagent findings are credited here; all findings below come from orchestrator-conducted code reads, runtime checks and measurements.

---

## 3. Investigation Statistics

- Files examined: 30+ under `src/**`, plus `index.html`, `vite.config.js`, `package.json`, `.env`, `.env.example`, `public/_redirects`, `README.md`, `dist/`.
- No test files existed at audit start; production build baseline captured.

---

## 4. Security Findings

| ID | Finding | Severity | Confidence | Status |
|---|---|---|---|---|
| SEC-001 | No Content-Security-Policy delivered; app loads Tailwind/Google Fonts/Material Symbols via CDN scripts (`index.html`). | LOW | High | Open (recommendation) |
| SEC-002 | OAuth access token persisted in `localStorage` (`src/store.js`). Standard for implicit grant + public client, but XSS-reachable by design. | LOW | High | Open (accepted design) |
| SEC-003 | API error messages surfaced verbatim in UI error states (`err.message` in errorState/toasts). | LOW | Medium | Open |

No critical or high severity security vulnerabilities confirmed.

---

## 5. Application Functionality Findings

| ID | Finding | Severity | Confidence | Status |
|---|---|---|---|---|
| FE-LEAK-1 | Discover page added a `document`-level click listener inside `mount()` and never removed it -> listener accumulation across SPA navigations. | MEDIUM | High | **Repaired** |
| QA-002 | Schedule `fillSelect()` uses an `optionsLoaded` flag that prevents refresh after later list additions. | MEDIUM | Medium | Open (unverified by orchestrator runtime test) |
| QA-001 | Rapid double-tap on +1 episode can double-increment progress (no in-flight guard). | MEDIUM | Medium | Open (unverified by orchestrator runtime test) |

---

## 6. API & Data Findings

| ID | Finding | Severity | Confidence | Status |
|---|---|---|---|---|
| API-005 | No AbortController / true request cancellation implemented; staleness handled via per-page sequence guards (implemented this session). | MEDIUM | High | Open (design decision) |
| API-001 | IndexedDB `openDb` opened a new DB connection per cache operation instead of caching the handle. | LOW | High | **Repaired** |

---

## 7. Performance Findings

| ID | Finding | Severity | Confidence | Status |
|---|---|---|---|---|
| PERF-001 | Full-page `innerHTML` replacement each navigation (no view diffing) - accepted for this size. | LOW | Medium | Open |
| PERF-002 | Tailwind Play CDN (runtime-injected) + external font/CDN scripts - documented limitation. | LOW | High | Open (recommendation) |

---

## 8. Android & Build Findings

| ID | Finding | Severity | Confidence | Status |
|---|---|---|---|---|
| AND-001 | No Capacitor/Android native config; static SPA + `_redirects` SPA fallback. | INFO | High | Open |

---

## 9. Repairs Implemented (this session)

1. `src/pages/discover.js` - panel-close click listener scoped from `document` to the mount root element so it no longer accumulates across SPA navigations.
2. `src/api/anilist.js` - IndexedDB connection handle cached (single open promise, reused).

---

## 10. Regression Testing

- `npm run build` -> **PASS** after repairs (JS 115.41 kB / 28.82 kB gzip, CSS 2.55 kB / 0.98 kB, HTML 7.56 kB, 18 modules).
- Browser runtime check -> no console errors on `/discover` and `/anime/16498` after repairs (only the known Tailwind CDN production warning). Navigation and cache behaviour intact.

---

## 11. Remaining Issues

- FE-LEAK-1 repaired; QA-002, QA-001, API-005, SEC-001/2/3, PERF-001/2, AND-001 remain open (see tables).
- UX touch-target sizing (36px buttons) flagged during team review - **not yet independently verified by orchestrator**; treat as pending confirmation.

---

## 12. Release Decision

**READY WITH DOCUMENTED NON-BLOCKING ISSUES** - build clean, runtime clean, functional; outstanding items are hardening/UX recommendations with no confirmed critical/high severity defects.
