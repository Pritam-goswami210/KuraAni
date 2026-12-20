// PAGE 5 — Profile & stats. Authenticated: real AniList account. Guest: local library + connect CTA.
import { shell, pageHeader, art, toast } from '../ui.js';
import { state, isAuthed, loadAniListUser, logout, entriesArray } from '../store.js';
import { beginLogin } from '../auth.js';
import { esc, STATUS_LABEL } from '../lib.js';

const STATUS_ORDER = [
  { key: 'WATCHING', label: 'Watching', color: '#5F6FC6' },
  { key: 'COMPLETED', label: 'Completed', color: '#BAC3FF' },
  { key: 'PAUSED', label: 'On Hold', color: '#F8BC55' },
  { key: 'DROPPED', label: 'Dropped', color: '#FFB4AB' },
  { key: 'PLANNING', label: 'Plan to Watch', color: '#8F909D' },
];

function donut(statuses) {
  const total = statuses.reduce((n, s) => n + s.count, 0);
  const denom = total || 1;
  const R = 32;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const segs = statuses.map((s) => {
    const len = (s.count / denom) * C;
    const el = `<circle class="donut-seg" cx="40" cy="40" r="${R}" fill="none" stroke="${s.color}" stroke-width="10"
      stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"
      transform="rotate(-90 40 40)" stroke-linecap="butt"></circle>`;
    offset += len;
    return el;
  }).join('');
  return `<svg viewBox="0 0 80 80" class="w-24 h-24 shrink-0" role="img" aria-label="Status breakdown chart">
    <circle cx="40" cy="40" r="${R}" fill="none" stroke="#34343A" stroke-width="10"></circle>
    ${segs}
    <text x="40" y="37" text-anchor="middle" class="fill-dark-on-surface font-headline" style="font-size:9px;font-weight:600">Anime</text>
    <text x="40" y="48" text-anchor="middle" class="fill-dark-on-surface-variant font-mono" style="font-size:8px">${total} titles</text>
  </svg>`;
}

function localStats() {
  const counts = { watching: 0, completed: 0, hold: 0, dropped: 0, plan: 0 };
  for (const e of entriesArray()) counts[e.status] = (counts[e.status] || 0) + 1;
  return { counts, total: entriesArray().length };
}

function statBox(value, label) {
  return `<div class="flex flex-col items-center gap-1 flex-1 py-gutter-sm">
    <span class="font-headline text-headline-md text-dark-on-surface tabular-nums">${esc(value)}</span>
    <span class="font-mono text-label-sm text-dark-on-surface-variant text-center">${esc(label)}</span>
  </div>`;
}

export default {
  render() {
    const authed = isAuthed();
    const user = state.auth.user;
    const html = shell({
      active: '',
      header: pageHeader({ title: 'Profile', subtitle: authed ? 'ANILIST SYNC' : 'GUEST MODE', back: history.state?.from || '/discover' }),
      body: authed && user
        ? authedBody(user)
        : guestBody(),
    });
    return { html, mount: authed ? mountAuthed : mountGuest };
  },
};

function guestBody() {
  const local = localStats();
  return `
  <section aria-label="Connect AniList" class="flex flex-col items-center gap-gutter-md text-center rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 p-gutter-lg">
    <div class="w-20 h-20 rounded-full bg-brand-indigo/30 border border-dark-primary/30 flex items-center justify-center">
      <span class="material-symbols-outlined text-display-lg text-dark-primary" aria-hidden="true">person</span>
    </div>
    <h1 class="font-headline text-headline-lg text-dark-on-surface">You're browsing as a guest</h1>
    <p class="font-body text-body-md text-dark-on-surface-variant max-w-[40ch]">Your list and reminders are stored on this device. Connect AniList to sync your watchlist, progress and profile stats.</p>
    <button type="button" id="connect-btn" class="w-full py-gutter-sm px-gutter-md rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg flex items-center justify-center gap-gutter-xs active:scale-[0.99] transition-transform duration-state-change">
      <span class="material-symbols-outlined text-body-lg" aria-hidden="true">link</span>
      Connect AniList
    </button>
    <p class="font-mono text-label-sm text-dark-on-surface-variant">Login is optional. Browsing and your device list work without it.</p>
  </section>

  <section aria-label="Local library stats" class="flex flex-col gap-gutter-sm">
    <h2 class="font-headline text-headline-md text-dark-on-surface">On this device</h2>
    <div class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 p-gutter-md">
      <div class="flex items-center justify-between gap-gutter-sm flex-wrap">
        ${Object.entries(local.counts).map(([k, n]) => `
          <div class="flex items-center gap-gutter-xs">
            <span class="w-2 h-2 rounded-full ${k === 'watching' ? 'bg-brand-indigo' : k === 'completed' ? 'bg-dark-primary' : k === 'hold' ? 'bg-warning' : k === 'dropped' ? 'bg-dark-error' : 'bg-dark-outline'}"></span>
            <span class="font-body text-body-sm text-dark-on-surface-variant">${STATUS_LABEL[k]} (${n})</span>
          </div>`).join('')}
      </div>
      <p class="font-mono text-mono-sm text-dark-primary mt-gutter-md">Total: ${local.total} titles</p>
    </div>
  </section>

  <a href="/discover" data-link class="w-full py-gutter-sm px-gutter-md rounded-lg bg-dark-surface-container/80 border border-dark-outline-variant/40 font-label text-label-lg text-dark-on-surface flex items-center justify-center gap-gutter-xs">
    <span class="material-symbols-outlined text-body-lg text-dark-primary" aria-hidden="true">explore</span>
    Browse anime
  </a>`;
}

function authedBody(user) {
  const stats = user.statistics?.anime || {};
  const statuses = (stats.statuses || [])
    .map((s) => ({ ...(STATUS_ORDER.find((o) => o.key === s.status) || { key: s.status, label: s.status, color: '#8F909D' }), count: s.count }))
    .filter((s) => s.count > 0);
  const rewatched = (stats.statuses || []).find((s) => s.status === 'REPEATING')?.count || 0;
  const joined = user.createdAt ? new Date(user.createdAt * 1000).getFullYear() : '';

  return `
  <section aria-label="AniList account" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 p-gutter-md flex flex-col gap-gutter-md">
    <div class="flex items-center gap-gutter-md">
      <div class="w-16 h-16 rounded-full overflow-hidden border-2 border-dark-primary/40 bg-dark-surface-container-high shrink-0">
        ${art({ src: user.avatar, alt: 'Profile avatar', title: user.name, cls: 'w-full h-full' })}
      </div>
      <div class="min-w-0 flex flex-col gap-1">
        <h1 class="font-headline text-headline-lg text-dark-on-surface truncate">${esc(user.name)}</h1>
        <div class="flex flex-col gap-0.5">
          ${joined ? `<span class="inline-flex items-center gap-gutter-xs font-body text-body-sm text-dark-on-surface-variant"><span class="material-symbols-outlined text-body-md" aria-hidden="true">calendar_today</span>Joined ${joined}</span>` : ''}
          <span class="inline-flex items-center gap-gutter-xs font-body text-body-sm text-dark-on-surface-variant"><span class="material-symbols-outlined text-body-md" aria-hidden="true">cloud_done</span>Synced with AniList</span>
        </div>
      </div>
    </div>
    ${user.about ? `<p class="font-body text-body-sm text-dark-on-surface-variant/90 line-clamp-3 whitespace-pre-line">${esc(user.about)}</p>` : ''}
  </section>

  <section aria-label="Anime statistics" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 p-gutter-md flex flex-col gap-gutter-md">
    <div class="flex items-center gap-gutter-md">
      ${donut(statuses)}
      <ul class="flex flex-col gap-1.5 min-w-0 flex-1">
        ${statuses.map((s) => `<li class="flex items-center justify-between gap-gutter-xs">
          <span class="inline-flex items-center gap-gutter-xs min-w-0"><span class="w-2 h-2 rounded-full shrink-0" style="background:${s.color}"></span><span class="font-body text-body-sm text-dark-on-surface-variant truncate">${esc(s.label)} (${s.count})</span></span>
        </li>`).join('')}
      </ul>
    </div>
    <div class="flex items-center justify-between border-t border-dark-outline-variant/40 pt-gutter-sm">
      <span class="font-mono text-mono-sm text-dark-on-surface-variant">Total</span>
      <span class="font-mono text-mono-sm text-dark-primary tabular-nums">${stats.count || 0}</span>
    </div>
    <div class="flex items-start divide-x divide-dark-outline-variant/40 border-t border-dark-outline-variant/40 pt-gutter-xs">
      ${statBox((((stats.minutesWatched || 0) / 1440)).toFixed(2), 'Days')}
      ${statBox((stats.episodesWatched || 0).toLocaleString(), 'Episodes')}
      ${statBox(stats.meanScore ? (stats.meanScore / 10).toFixed(2) : '—', 'Mean Score')}
      ${statBox(rewatched, 'Rewatched')}
    </div>
  </section>

  <div class="flex flex-col gap-gutter-sm">
    <a href="${esc(user.siteUrl || `https://anilist.co/user/${user.name}`)}" target="_blank" rel="noopener noreferrer" class="w-full py-gutter-sm px-gutter-md rounded-lg bg-dark-surface-container/80 border border-dark-outline-variant/40 font-label text-label-lg text-dark-on-surface flex items-center justify-center gap-gutter-xs hover:border-dark-primary/60 transition-colors">
      VIEW PROFILE ON ANILIST
      <span class="material-symbols-outlined text-body-lg" aria-hidden="true">open_in_new</span>
    </a>
    <button type="button" id="sync-btn" class="w-full py-gutter-sm px-gutter-md rounded-lg bg-dark-surface-container/80 border border-dark-outline-variant/40 font-label text-label-lg text-dark-on-surface flex items-center justify-center gap-gutter-xs hover:border-dark-primary/60 transition-colors">
      <span class="material-symbols-outlined text-body-lg text-dark-primary" aria-hidden="true">sync</span>
      Re-sync list &amp; stats
    </button>
    <button type="button" id="logout-btn" class="w-full py-gutter-sm px-gutter-md rounded-lg border border-dark-error/40 text-dark-error font-label text-label-md flex items-center justify-center gap-gutter-xs">
      <span class="material-symbols-outlined text-body-lg" aria-hidden="true">logout</span>
      Disconnect AniList
    </button>
  </div>`;
}

function mountGuest(root) {
  root.querySelector('#connect-btn').addEventListener('click', () => beginLogin());
}

async function mountAuthed(root) {
  // Refresh account data so a changed avatar/banner appears without a manual re-sync.
  loadAniListUser().then(() => {
    const img = root.querySelector('img[alt="Profile avatar"]');
    const fresh = state.auth.user?.avatar;
    if (img && fresh && img.src !== fresh) img.src = fresh;
  }).catch(() => { /* keep cached profile if the refresh fails */ });

  root.querySelector('#logout-btn').addEventListener('click', () => {
    logout();
    toast('Disconnected from AniList');
    location.assign('/profile');
  });

  const syncBtn = root.querySelector('#sync-btn');
  syncBtn?.addEventListener('click', async () => {
    syncBtn.disabled = true;
    syncBtn.classList.add('opacity-60');
    try {
      await loadAniListUser();
      toast('Synced with AniList');
      location.reload();
    } catch (err) {
      toast(err.message || 'Sync failed');
      syncBtn.disabled = false;
      syncBtn.classList.remove('opacity-60');
    }
  });
}
