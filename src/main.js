// Router + app shell. History API so every route survives refresh and deep links.
import './styles.css';
import { state } from './store.js';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { hydrateCache, prefetchAnime } from './api/anilist.js';
import { initLocalNotifications, setReminderTapHandler, scheduleReminderNotification, cancelReminderNotification } from './notifications.js';
import { initNavPill, capturePill } from './nav-pill.js';
import { resolveAndroidBack } from './nav-back.js';
import discover from './pages/discover.js';
import myList from './pages/mylist.js';
import detail from './pages/detail.js';
import upcoming from './pages/upcoming.js';
import profile from './pages/profile.js';
import schedule from './pages/schedule.js';
import authCallback from './pages/callback.js';
import notFound from './pages/404.js';

const app = document.getElementById('app');

const ROUTES = [
  { re: /^\/$/, page: discover, title: 'Discover' },
  { re: /^\/discover$/, page: discover, title: 'Discover' },
  { re: /^\/my-list$/, page: myList, title: 'My List' },
  { re: /^\/upcoming$/, page: upcoming, title: 'Upcoming' },
  { re: /^\/schedule$/, page: schedule, title: 'Schedule' },
  { re: /^\/profile$/, page: profile, title: 'Profile' },
  { re: /^\/anime\/(\d+)$/, page: detail, title: 'Anime' },
  { re: /^\/auth\/callback$/, page: authCallback, title: 'Connecting…' },
];

let current = null;

// In-app history index. PushState increases it; popstate restores it from state.
// Android Back uses it to decide between going back and going Home.
let historyIndex = Number.isInteger(history.state?.idx) ? history.state.idx : 0;
if (!Number.isInteger(history.state?.idx)) {
  history.replaceState({ ...(history.state || {}), idx: 0 }, '', location.href);
}

function match(path) {
  for (const r of ROUTES) {
    const m = path.match(r.re);
    if (m) return { route: r, params: m.slice(1) };
  }
  return { route: { page: notFound, title: 'Not found' }, params: [] };
}

export function navigate(url, { replace = false } = {}) {
  const from = location.pathname + location.search;
  const next = new URL(url, location.origin);
  const target = next.pathname + next.search + next.hash;
  const currentUrl = location.pathname + location.search + location.hash;
  // Never push the same screen twice (Back would otherwise appear stuck).
  if (!replace && target === currentUrl) {
    render();
    return;
  }
  if (replace) {
    history.replaceState({ from, idx: historyIndex }, '', url);
  } else {
    historyIndex += 1;
    history.pushState({ from, idx: historyIndex }, '', url);
  }
  render();
}

function goHome() {
  if (location.pathname === '/' && !location.search) {
    render();
    return;
  }
  // Replace so pressing Back on Home exits normally instead of returning here.
  navigate('/', { replace: true });
}

export function render({ preserveScroll = false } = {}) {
  const scrollY = window.scrollY;
  const { pathname, search } = location;
  const { route, params } = match(pathname);
  const query = Object.fromEntries(new URLSearchParams(search));

  current = { route, params, query };

  let page;
  try {
    page = route.page.render({
      params,
      query,
      path: pathname,
      refresh: () => render({ preserveScroll: true }),
      navigate,
    });
  } catch (err) {
    console.error(err);
  }

  if (!page) {
    app.innerHTML = notFound.render({}).html;
    return;
  }

  capturePill(app);
  app.innerHTML = page.html;
  document.title = `${typeof route.title === 'function' ? route.title(params) : route.title} — KuraAni`;

  if (preserveScroll) window.scrollTo(0, scrollY);
  else window.scrollTo(0, 0);

  // Rebuild the nav indicator synchronously (no rAF) so the slide starts on the
  // first paint and still works when the tab is backgrounded.
  initNavPill(app);

  const root = app.firstElementChild;
  Promise.resolve(page.mount?.(root)).catch((err) => {
    console.error(err);
  });
}

// Any internal link with data-link is handled by the router.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a) return;
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href');
  if (!href || href.startsWith('http') || href.startsWith('#')) return;
  e.preventDefault();
  navigate(href);
});

window.addEventListener('popstate', (e) => {
  const idx = e.state?.idx;
  if (Number.isInteger(idx)) historyIndex = Math.max(0, idx);
  else historyIndex = Math.max(0, historyIndex - 1);
  render();
});

// ── Deep link handling (AniList OAuth callback via custom URI scheme) ───────
// On Android, AniList redirects to kuraani://auth/callback#access_token=...
// Capacitor's App plugin delivers this via appUrlOpen. We re-route the WebView
// so the callback page can read the token from location.hash.
if (Capacitor.isNativePlatform()) {
  // Android system Back: use the existing History API stack. Never auto-exit
  // from an inner section, and always exit normally when already on Home.
  App.addListener('backButton', () => {
    const action = resolveAndroidBack({
      pathname: location.pathname,
      canGoBack: historyIndex > 0,
    });
    if (action === 'exit') App.exitApp();
    else if (action === 'home') goHome();
    else history.back();
  });

  App.addListener('appUrlOpen', (data) => {
    try {
      const url = data.url;
      const hashIndex = url.indexOf('#');
      const hashPart = hashIndex >= 0 ? url.substring(hashIndex) : '';
      if (hashPart) {
        // Persist the OAuth hash fragment (Android intent filters strip fragments,
        // so we store it here for the callback page to read).
        localStorage.setItem('kuraani:oauth_hash', hashPart);
      }
      navigate('/auth/callback' + hashPart);
    } catch { /* ignore malformed deep links */ }
  });
}

// ── Local reminder notifications (only while the app is open) ─────────────
let notified = new Set();
try {
  notified = new Set(JSON.parse(sessionStorage.getItem('kuraani:notified') || '[]'));
} catch {
  // Corrupted sessionStorage: start fresh
}

function checkDueReminders() {
  // Native (Capacitor/Android) delivery is handled by scheduled local notifications; the Web Notification fallback is for plain browsers only.
  if (Capacitor.isNativePlatform()) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const now = Date.now();
  for (const r of state.reminders) {
    if (!r.enabled || r.timeKnown === false) continue;
    const at = new Date(`${r.date}T${(r.time || '00:00')}:00`).getTime();
    const key = `${r.id}:${r.date}:${r.time}`;
    if (at <= now && now - at < 90_000 && !notified.has(key)) {
      notified.add(key);
      sessionStorage.setItem('kuraani:notified', JSON.stringify([...notified].slice(-100)));
      try {
        new Notification(r.title, { body: r.mode === 'Weekly' ? 'New episode reminder' : 'Premiere reminder', tag: key });
      } catch { /* notification blocked */ }
    }
  }
}
setInterval(checkDueReminders, 30_000);

// ── Native notifications: channel, tap handling, schedule reconciliation ────
setReminderTapHandler((path) => navigate(path));

async function reconcileReminders() {
  for (const r of state.reminders) {
    try {
      if (r.enabled) await scheduleReminderNotification(r);
      else await cancelReminderNotification(r);
    } catch { /* ignore */ }
  }
}

initLocalNotifications()
  .then(reconcileReminders)
  .catch(() => {});

// Hydrate the persisted public-data cache before the first render so cold starts
// can paint instantly from IndexedDB instead of waiting on the network.
// The boot screen (cat loader) is part of index.html; hold it long enough to be
// seen instead of flashing for one frame when the cache is already warm.
const BOOT_MIN_MS = 3000;
const bootStartedAt = performance.now();
function endBoot() {
  const remaining = BOOT_MIN_MS - (performance.now() - bootStartedAt);
  if (remaining > 0) {
    setTimeout(() => {
      performance.mark?.('kuraani:boot-end');
      render();
    }, remaining);
  } else {
    performance.mark?.('kuraani:boot-end');
    render();
  }
}
hydrateCache().then(endBoot).catch(endBoot);

// Prefetch a detail payload shortly after hover intent (dedupes with in-flight loads).
const prefetchTimers = new Map();
document.addEventListener('pointerover', (e) => {
  const a = e.target.closest?.('a[data-link]');
  if (!a) return;
  const m = /\/anime\/(\d+)/.exec(a.getAttribute('href') || '');
  if (!m) return;
  const id = Number(m[1]);
  if (prefetchTimers.has(id)) return;
  const t = setTimeout(() => {
    prefetchTimers.delete(id);
    prefetchAnime(id);
  }, 160);
  prefetchTimers.set(id, t);
});
document.addEventListener('pointerout', (e) => {
  const a = e.target.closest?.('a[data-link]');
  if (!a) return;
  if (e.relatedTarget && a.contains(e.relatedTarget)) return; // still inside same anchor
  const m = /\/anime\/(\d+)/.exec(a.getAttribute('href') || '');
  if (!m) return;
  const t = prefetchTimers.get(Number(m[1]));
  if (t) {
    clearTimeout(t);
    prefetchTimers.delete(Number(m[1]));
  }
});

// ── Bottom nav liquid pill ──────────────────────────────────────────────
// Initialized inside render() right after the shell is swapped, so the pill
// is seeded from the outgoing tab in the same frame.
