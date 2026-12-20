// Shared shell + presentational components. Markup mirrors the Stitch exports.
import { state, isAuthed } from './store.js';
import { esc, titleOf, studioOf, posterOf, bannerOf, formatLabel, STATUS_LABEL, initialsOf, timeLabel } from './lib.js';

export const emblem = () => `
<div class="w-9 h-9 rounded-md bg-brand-indigo flex items-center justify-center border border-dark-primary/30 shrink-0" aria-hidden="true">
  <svg viewBox="0 0 64 64" class="w-7 h-7" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="30" y="9" width="4.5" height="28" rx="1" fill="#BAC3FF"></rect>
    <path d="M16 14H48C48 17 45.5 18.5 42 18.5H22C18.5 18.5 16 17 16 14Z" fill="#BAC3FF"></path>
    <path d="M19.5 22H44.5C44.5 24.8 42.5 26 39.5 26H24.5C21.5 26 19.5 24.8 19.5 22Z" fill="#BAC3FF"></path>
    <rect x="27.5" y="29" width="9" height="10" rx="1" fill="#BAC3FF"></rect>
    <path d="M13 31H25.5V41H21.5V35.5L17.5 39.5V35.5C17.5 44 15.5 49 11 52L13.5 45.5C15 41.5 15.5 36.5 13 31Z" fill="#FFFFFF"></path>
    <path d="M38.5 31H51C51 34 48.5 35.5 45.5 35.5H42.5V39H46.5V42H42.5V46L49 41.5L51 44L44.5 49L47.5 52.5L43 53.5C39.5 49.5 38.5 43 38.5 36.5V31Z" fill="#FFFFFF"></path>
    <path d="M21 50.5C26.5 52 31.5 49.5 35 45.5L37.5 48C33 53 27 56 20 54L21 50.5Z" fill="#BAC3FF"></path>
  </svg>
</div>`;

const atmosphere = () => `
<div class="absolute inset-0 pointer-events-none z-0 overflow-hidden atmosphere" aria-hidden="true"></div>`;

const icon = (name, cls = 'text-body-lg') => `<span class="material-symbols-outlined ${cls}" aria-hidden="true">${name}</span>`;

const avatarBtn = () => {
  const user = isAuthed() ? state.auth.user : null;
  return `
  <a href="/profile" data-link aria-label="Open user profile" class="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high/75 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/50 hover:border-dark-primary/60 active:scale-95 transition-transform duration-state-change ease-state-change overflow-hidden">
    ${user?.avatar ? `<img src="${esc(user.avatar)}" alt="" class="w-full h-full object-cover">` : icon('person')}
  </a>`;
};

const bellBtn = () => `
  <a href="/schedule" data-link aria-label="Open release notifications" class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high/75 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/50 hover:border-dark-primary/60 active:scale-95 transition-transform duration-state-change ease-state-change">
    ${icon('notifications', 'text-headline-md')}
  </a>`;

export function brandHeader() {
  return `
<header class="sticky top-0 z-30 px-page-margin pb-gutter-md safe-top bg-dark-background/65 backdrop-blur-xl border-b border-dark-outline-variant/40 flex items-center justify-between gap-gutter-md">
  <div class="flex items-center gap-gutter-sm">
    ${emblem()}
    <div class="flex flex-col">
      <span class="font-headline text-headline-sm text-dark-on-surface leading-none">List Your Anime</span>
      <span class="font-mono text-mono-sm text-dark-primary">AniList Live</span>
    </div>
  </div>
  <div class="flex items-center gap-gutter-sm">${avatarBtn()}${bellBtn()}</div>
</header>`;
}

export function pageHeader({ title, subtitle, back = '/discover', action = '' }) {
  return `
<header class="sticky top-0 z-30 px-page-margin pb-gutter-md safe-top bg-dark-background/65 backdrop-blur-xl border-b border-dark-outline-variant/40 flex items-center justify-between gap-gutter-md">
  <div class="flex items-center gap-gutter-sm min-w-0">
    <a href="${back}" data-link aria-label="Back" class="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high/75 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/50 hover:border-dark-primary/60 active:scale-95 transition-transform duration-state-change ease-state-change">
      ${icon('arrow_back', 'text-headline-md')}
    </a>
    <div class="flex flex-col min-w-0">
      <span class="font-headline text-headline-sm text-dark-on-surface leading-none truncate">${esc(title)}</span>
      ${subtitle ? `<span class="font-mono text-mono-sm text-dark-primary truncate">${esc(subtitle)}</span>` : ''}
    </div>
  </div>
  <div class="flex items-center gap-gutter-sm shrink-0">${action}</div>
</header>`;
}

const NAV = [
  { href: '/discover', icon: 'explore', label: 'Discover', key: 'discover' },
  { href: '/my-list', icon: 'bookmarks', label: 'My List', key: 'my-list' },
  { href: '/upcoming', icon: 'event_upcoming', label: 'Upcoming', key: 'upcoming' },
  { href: '/schedule', icon: 'calendar_month', label: 'Schedule', key: 'schedule' },
];

export function bottomNav(active) {
  return `
<nav aria-label="Primary navigation" class="fixed bottom-[calc(var(--safe-bottom)+16px)] left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[358px] z-40 rounded-xl bg-dark-surface-container-high/45 backdrop-blur-xl border border-dark-outline-variant/50 px-gutter-sm py-gutter-xs">
  <ul class="grid grid-cols-4 items-center relative">
    ${NAV.map((n) => {
      const on = n.key === active;
      return `<li>
      <a href="${n.href}" data-link ${on ? 'aria-current="page"' : ''} class="nav-link flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs rounded-lg ${on ? 'text-dark-primary' : 'text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change'}">
        <span class="material-symbols-outlined text-headline-md" ${on ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${n.icon}</span>
        <span class="font-mono text-label-sm">${n.label}</span>
      </a>
    </li>`;
    }).join('')}
  </ul>
</nav>`;
}

export function shell({ active, header, body, mainClass = 'px-page-margin pt-gutter-lg', nav = true, rootClass = '', backdrop = '' }) {
  // The nav must stay a sibling of .page-in: a permanent transform would make position:fixed resolve against it.
  return `
<div class="app-shell w-full max-w-md mx-auto bg-dark-background flex flex-col relative overflow-hidden ${rootClass} ${nav ? 'pb-[calc(var(--safe-bottom)+96px)]' : 'pb-gutter-lg'}">
  ${atmosphere()}
  ${backdrop}
  <div class="page-in flex flex-col flex-1 min-w-0">
    ${header}
    <main class="relative z-10 flex-1 flex flex-col gap-gutter-xl ${mainClass}">${body}</main>
  </div>
  ${nav ? bottomNav(active) : ''}
</div>`;
}

// ── Images with initials fallback (no broken-image icons) ──────────────────
export function art({ src, alt, title, cls = '', imgCls = 'w-full h-full object-cover', priority = false }) {
  return `<div class="relative overflow-hidden bg-dark-surface-container-high ${cls}">
    <span class="absolute inset-0 flex items-center justify-center font-headline text-headline-sm text-dark-on-surface-variant/70 select-none">${esc(initialsOf(title))}</span>
    ${src ? `<img src="${esc(src)}" alt="${esc(alt || '')}" loading="${priority ? 'eager' : 'lazy'}" fetchpriority="${priority ? 'high' : 'auto'}" decoding="async" class="${imgCls} relative" onerror="this.remove()">` : ''}
  </div>`;
}

export const stars = (score, cls = '') => `
<span class="inline-flex items-center gap-gutter-xs ${cls}">
  <span class="material-symbols-outlined text-body-sm text-warning" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span>
  <span class="font-mono text-mono-sm text-dark-on-surface tabular-nums">${score ? (score / 10).toFixed(1) : '—'}</span>
</span>`;

/** TMDB-style compact card used by the trending grid. */
export function animeCard(m) {
  const eps = m.episodes ? `${m.episodes} EPISODES` : formatLabel(m.format).toUpperCase();
  const upcoming = m.status === 'NOT_YET_RELEASED';
  return `
<a href="/anime/${m.id}" data-link class="card-lift h-full flex flex-col gap-gutter-sm group">
  <div class="relative w-full aspect-[3/4] rounded-md bg-dark-surface-container-high overflow-hidden border border-dark-outline-variant/30 group-hover:border-dark-primary/60 transition-colors duration-state-change ease-state-change">
    ${art({ src: posterOf(m), alt: `${titleOf(m)} poster`, title: titleOf(m), cls: 'w-full h-full' })}
    <div class="absolute top-gutter-xs right-gutter-xs inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-lowest/85 backdrop-blur-sm">
      ${upcoming
        ? `<span class="font-mono text-mono-sm text-dark-primary tabular-nums">Upcoming</span>`
        : `<span class="material-symbols-outlined text-body-sm text-warning" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span><span class="font-mono text-mono-sm text-dark-on-surface tabular-nums">${m.averageScore ? (m.averageScore / 10).toFixed(1) : '—'}</span>`}
    </div>
  </div>
  <div class="flex flex-col gap-gutter-xs flex-1 justify-between">
    <div class="min-w-0">
      <h3 class="font-headline text-headline-sm text-dark-on-surface line-clamp-1">${esc(titleOf(m))}</h3>
      <p class="font-body text-body-sm text-dark-on-surface-variant line-clamp-1">${esc([studioOf(m), formatLabel(m.format)].filter(Boolean).join(' · ') || '—')}</p>
    </div>
    <span class="font-mono text-mono-sm text-dark-primary tabular-nums">${esc(eps)}</span>
  </div>
</a>`;
}

export function spotlightCard(m, i = 0) {
  const entry = state.entries[m.id];
  const saved = Boolean(entry);
  const upcoming = m.status === 'NOT_YET_RELEASED';
  return `
<article class="spotlight-card shrink-0 w-[264px] snap-center flex flex-col gap-gutter-sm origin-center will-change-transform" style="transform: scale(${i === 0 ? 1 : 0.84}); opacity: ${i === 0 ? 1 : 0.72};">
  <div class="relative w-full aspect-[4/4] rounded-xl bg-dark-surface-container/35 backdrop-blur-xl border border-dark-outline-variant/40 overflow-hidden">
    ${art({ src: posterOf(m), alt: `${titleOf(m)} artwork`, title: titleOf(m), cls: 'w-full h-full', priority: i === 0 })}
    <a href="/anime/${m.id}" data-link aria-label="Open ${esc(titleOf(m))}" class="absolute inset-0 rounded-xl"></a>
    <div class="absolute top-gutter-sm left-gutter-sm inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-lowest/85 backdrop-blur-md border border-dark-outline-variant/40">
      ${upcoming
        ? `<span class="font-mono text-mono-sm text-dark-primary tabular-nums">Upcoming</span>`
        : `<span class="material-symbols-outlined text-body-sm text-warning" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span><span class="font-mono text-mono-sm text-dark-on-surface tabular-nums">${m.averageScore ? (m.averageScore / 10).toFixed(1) : '—'}</span>`}
    </div>
    <div class="absolute top-gutter-sm right-gutter-sm flex items-center gap-gutter-xs">
      <button type="button" data-share="${m.id}" aria-label="Share ${esc(titleOf(m))}" class="tap inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container-lowest/85 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/40 hover:border-dark-primary/60 transition-colors duration-state-change">${icon('share', 'text-body-md')}</button>
      <button type="button" data-bookmark="${m.id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove' : 'Bookmark'} ${esc(titleOf(m))}" class="tap inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors duration-state-change ${saved ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-lowest/85 backdrop-blur-md text-dark-on-surface border-dark-outline-variant/40 hover:border-dark-primary/60'}">
        <span class="material-symbols-outlined text-body-md" ${saved ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${saved ? 'bookmark' : 'bookmark_border'}</span>
      </button>
    </div>
  </div>
  <a href="/anime/${m.id}" data-link class="flex items-baseline justify-between gap-gutter-sm px-gutter-xs">
    <h2 class="font-headline text-headline-sm text-dark-on-surface truncate">${esc(titleOf(m))}</h2>
    <span class="font-mono text-mono-sm text-dark-on-surface-variant shrink-0 tabular-nums">${esc([m.seasonYear, formatLabel(m.format)].filter(Boolean).join(' · '))}</span>
  </a>
</article>`;
}

export function bannerCard(m, meta, priority = false) {
  const reminder = meta.reminder;
  return `
<article class="card-lift relative w-full aspect-[16/9] rounded-lg border border-dark-outline-variant/35 overflow-hidden flex flex-col justify-between p-gutter-md" data-season="${esc(meta.season || '')}">
  <div class="absolute inset-0">
    ${art({ src: bannerOf(m), alt: `${titleOf(m)} key visual`, title: titleOf(m), cls: 'w-full h-full', imgCls: 'w-full h-full object-cover object-center', priority })}
  </div>
  <div class="absolute inset-0 bg-gradient-to-r from-dark-background/95 via-dark-background/70 to-dark-background/35" aria-hidden="true"></div>
  <div class="relative z-10 flex items-center justify-between gap-gutter-sm">
    <span class="font-mono text-mono-sm text-dark-primary tabular-nums">${esc(meta.caption)}</span>
    <button type="button" data-remind="${m.id}" aria-pressed="${Boolean(reminder)}" aria-label="Toggle reminder for ${esc(titleOf(m))}" ${meta.remindable ? '' : 'disabled title="Release date not announced"'} class="tap inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors duration-state-change ${reminder ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-lowest/80 text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'} ${meta.remindable ? '' : 'opacity-40 cursor-not-allowed'}">
      <span class="material-symbols-outlined text-body-md ${reminder ? '' : 'text-dark-primary'}" ${reminder ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${reminder ? 'notifications_active' : 'notifications_none'}</span>
    </button>
  </div>
  <a href="/anime/${m.id}" data-link class="relative z-10 flex flex-col gap-gutter-xs max-w-[70%]">
    <h2 class="font-display text-headline-lg text-white leading-tight line-clamp-2">${esc(titleOf(m))}</h2>
    <div class="flex items-center gap-gutter-xs pt-gutter-xs flex-wrap">
      ${meta.month ? `<span class="px-gutter-sm py-0.5 rounded-sm bg-dark-primary-container text-dark-on-primary-container font-mono text-mono-sm tabular-nums">${esc(meta.month)}</span>` : ''}
      <span class="px-gutter-sm py-0.5 rounded-sm bg-dark-surface-container-lowest/85 border border-dark-outline-variant/60 font-mono text-mono-sm text-dark-on-surface">${esc(meta.tag)}</span>
    </div>
  </a>
</article>`;
}

export function libraryRow(entry) {
  const m = entry.media || {};
  const total = m.episodes || 0;
  const pct = total ? Math.min(100, (entry.progress / total) * 100) : 0;
  return `
<article class="library-item p-gutter-md flex items-center gap-gutter-md card-lift" data-entry="${entry.mediaId}">
  <a href="/anime/${entry.mediaId}" data-link class="shrink-0">
    ${art({ src: posterOf(m), alt: `${titleOf(m)} poster`, title: titleOf(m), cls: 'w-14 h-20 rounded-md border border-dark-outline-variant/40' })}
  </a>
  <div class="flex-1 min-w-0 flex flex-col gap-gutter-xs">
    <div class="flex items-center justify-between gap-gutter-sm">
      <a href="/anime/${entry.mediaId}" data-link class="min-w-0"><h2 class="font-headline text-headline-sm text-dark-on-surface truncate">${esc(titleOf(m))}</h2></a>
      ${stars(m.averageScore, 'shrink-0')}
    </div>
    <span class="font-body text-body-sm text-dark-on-surface-variant truncate">${esc(STATUS_LABEL[entry.status] || '')}${studioOf(m) ? ` · ${esc(studioOf(m))}` : ''}</span>
    <div class="flex items-center gap-gutter-sm pt-gutter-xs">
      <div class="flex-1 h-1.5 rounded-full bg-dark-surface-container-highest overflow-hidden">
        <div class="progress-fill h-full bg-dark-primary-container" style="width: ${pct.toFixed(1)}%;"></div>
      </div>
      <span class="ep-counter font-mono text-mono-sm text-dark-on-surface-variant tabular-nums shrink-0">${entry.progress} / ${total || '?'} ep</span>
    </div>
  </div>
  <div class="shrink-0 flex flex-col items-center gap-gutter-xs">
    <button type="button" data-ep="${entry.mediaId}" aria-label="Log next episode for ${esc(titleOf(m))}" class="tap inline-flex items-center justify-center w-11 h-11 rounded-lg bg-dark-surface-container text-dark-primary border border-dark-outline-variant/50 hover:border-dark-primary/60">${icon('add', 'text-headline-lg')}</button>
    <button type="button" data-remove="${entry.mediaId}" aria-label="Remove ${esc(titleOf(m))} from My List" class="tap inline-flex items-center justify-center w-11 h-7 rounded-md text-dark-error border border-dark-error/40 hover:bg-dark-error/10 transition-colors duration-state-change">${icon('delete', 'text-[14px]')}</button>
  </div>
</article>`;
}

export function reminderRow(r) {
  return `
<article class="p-gutter-md flex items-center justify-between gap-gutter-md" data-reminder="${r.id}">
  <a href="/anime/${r.mediaId}" data-link class="flex items-center gap-gutter-md min-w-0">
    ${art({ src: r.cover, alt: `${r.title} poster`, title: r.title, cls: 'w-12 h-16 rounded-md border border-dark-outline-variant/40 shrink-0' })}
    <div class="flex flex-col gap-gutter-xs min-w-0">
      <div class="flex items-center gap-gutter-xs">
        <span class="w-2 h-2 rounded-full ${r.enabled ? 'bg-warning' : 'bg-dark-outline'} shrink-0" aria-hidden="true"></span>
        <h3 class="font-headline text-headline-sm ${r.enabled ? 'text-dark-on-surface' : 'text-dark-on-surface-variant'} truncate">${esc(r.title)}</h3>
      </div>
      <span class="font-body text-body-sm text-dark-on-surface-variant truncate">${esc(r.mode === 'Weekly' ? 'Weekly Watch' : 'Premiere')}${r.studio ? ` · ${esc(r.studio)}` : ''}</span>
      <div class="flex items-center gap-gutter-xs flex-wrap">
        ${r.episode ? `<span class="px-gutter-sm py-0.5 rounded-sm bg-dark-surface-container-highest font-mono text-mono-sm text-dark-on-surface tabular-nums">Ep ${String(r.episode).padStart(2, '0')}</span>` : ''}
        <span class="px-gutter-sm py-0.5 rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant/40 font-mono text-mono-sm text-dark-primary tabular-nums">${r.timeKnown === false ? 'Time TBA' : esc(timeLabel(r.time))}</span>
      </div>
    </div>
  </a>
  <div class="flex items-center gap-gutter-xs shrink-0">
    <button type="button" data-reminder-toggle="${r.id}" aria-pressed="${r.enabled}" aria-label="${r.enabled ? 'Disable' : 'Enable'} reminder for ${esc(r.title)}" class="tap w-10 h-10 rounded-full ${r.enabled ? 'bg-dark-surface-container-high text-warning' : 'bg-dark-surface-container text-dark-on-surface-variant'} border border-dark-outline-variant/50 flex items-center justify-center transition-colors duration-state-change">
      <span class="material-symbols-outlined text-headline-md" ${r.enabled ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${r.enabled ? 'notifications_active' : 'notifications_off'}</span>
    </button>
    <button type="button" data-reminder-edit="${r.id}" aria-label="Edit reminder for ${esc(r.title)}" class="tap w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/50 flex items-center justify-center">${icon('edit', 'text-body-md')}</button>
    <button type="button" data-reminder-delete="${r.id}" aria-label="Delete reminder for ${esc(r.title)}" class="tap w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/50 flex items-center justify-center">${icon('delete', 'text-body-md')}</button>
  </div>
</article>`;
}

export function emptyState({ icon: ic = 'search_off', title, body, action = '' }) {
  return `
<div class="flex flex-col items-center justify-center gap-gutter-sm text-center py-section px-gutter-lg">
  <span class="material-symbols-outlined text-display-lg text-dark-primary/70" aria-hidden="true">${ic}</span>
  <h3 class="font-headline text-headline-sm text-dark-on-surface">${esc(title)}</h3>
  ${body ? `<p class="font-body text-body-md text-dark-on-surface-variant max-w-[38ch]">${esc(body)}</p>` : ''}
  ${action}
</div>`;
}

export function errorState(msg, retryAttr = 'data-retry') {
  return `
<div class="flex flex-col items-center justify-center gap-gutter-md text-center py-section px-gutter-lg">
  <span class="material-symbols-outlined text-display-lg text-dark-error" aria-hidden="true">cloud_off</span>
  <h3 class="font-headline text-headline-sm text-dark-on-surface">Couldn't load this</h3>
  <p class="font-body text-body-md text-dark-on-surface-variant max-w-[40ch]">${esc(msg)}</p>
  <button type="button" ${retryAttr} class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg active:scale-95 transition-transform duration-state-change">Try again</button>
</div>`;
}

export const skeletonCard = () => `
<div class="flex flex-col gap-gutter-sm">
  <div class="w-full aspect-[3/4] rounded-md skeleton"></div>
  <div class="h-4 w-4/5 rounded skeleton"></div>
  <div class="h-3 w-3/5 rounded skeleton"></div>
</div>`;

export const skeletonGrid = (n = 4) => `<div class="grid grid-cols-2 gap-gutter-md">${Array.from({ length: n }, skeletonCard).join('')}</div>`;

export const skeletonBanner = () => `<div class="w-full aspect-[16/9] rounded-lg skeleton"></div>`;

// Call right after replacing skeleton HTML: fades the content in while one
// shimmer sweep crosses the container, then cleans up the class.
export function revealAfterSkeleton(el) {
  if (!el) return;
  clearTimeout(el._handoffT);
  el.classList.remove('skeleton-handoff');
  void el.offsetWidth;
  el.classList.add('skeleton-handoff');
  el._handoffT = setTimeout(() => el.classList.remove('skeleton-handoff'), 500);
}

// ── Toast ──────────────────────────────────────────────────────────────────
// A single non-stacking slot: rapid taps replace/update the visible message
// instead of piling notifications over the screen.
let currentToast = null;
export function toast(message) {
  let host = document.getElementById('toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast-host';
    host.className = 'fixed inset-x-0 bottom-[calc(var(--safe-bottom)+112px)] z-50 flex flex-col items-center gap-2 px-4 pointer-events-none';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }

  const finish = (el) => {
    el.style.transition = 'opacity 200ms';
    el.style.opacity = '0';
    setTimeout(() => {
      el.remove();
      if (currentToast === el) currentToast = null;
    }, 220);
  };

  // Reuse the visible slot so repeated messages coalesce into one notification.
  if (currentToast && currentToast.parentElement === host) {
    currentToast.textContent = message;
    currentToast.style.opacity = '1';
    currentToast.style.transition = '';
    clearTimeout(currentToast._t);
    currentToast._t = setTimeout(() => finish(currentToast), 2200);
    return;
  }

  const el = document.createElement('div');
  el.className = 'fade-in max-w-[320px] rounded-full bg-dark-surface-container-highest/95 backdrop-blur-md border border-dark-outline-variant/60 px-4 py-2 font-body text-body-sm text-dark-on-surface shadow-lg';
  el.textContent = message;
  currentToast = el;
  host.appendChild(el);
  el._t = setTimeout(() => finish(el), 2200);
}

/** Native share with clipboard fallback (works without Clipboard API in WebViews). */
export async function shareAnime(m) {
  const url = `${location.origin}/anime/${m.id}`;
  const data = { title: titleOf(m), text: `${titleOf(m)} on KuraAni`, url };
  try {
    if (navigator.share) {
      await navigator.share(data);
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  const copied = await copyText(url);
  toast(copied ? 'Link copied' : 'Could not copy the link');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API needs a secure context and permission; older WebViews do not have it.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
