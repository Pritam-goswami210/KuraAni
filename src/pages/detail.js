// PAGE 3 — Anime Detail. Everything derives from the AniList id in the URL.
import { animeById } from '../api/anilist.js';
import { navigate } from '../main.js';
import {
  shell, pageHeader, art, errorState, toast, shareAnime, revealAfterSkeleton,
} from '../ui.js';
import { entryOf, removeEntry, bumpProgress, setStatus, reminderFor, saveReminder, removeReminder } from '../store.js';
import {
  esc, titleOf, studioOf, formatLabel, releaseLabel, stripHtml, STATUS_LABEL, countdown,
} from '../lib.js';
import { reminderDateFor } from './discover.js';

const STATUSES = ['watching', 'plan', 'completed', 'hold', 'dropped'];
const STATUS_ICON = { watching: 'play_circle', plan: 'bookmark_add', completed: 'task_alt', hold: 'pause_circle', dropped: 'cancel' };

/** Blurred copy of the poster, clipped to the app container (Anime Detail only). */
const detailBackdrop = () => '<div class="detail-backdrop" aria-hidden="true"><div class="detail-backdrop-art"></div></div>';

function skeletonPage() {
  return shell({
    active: '',
    rootClass: 'detail-inter',
    backdrop: detailBackdrop(),
    header: pageHeader({ title: 'Anime', subtitle: 'AniList', back: '/discover' }),
    body: `
      <div class="w-full aspect-[3/4] rounded-xl skeleton"></div>
      <div class="grid grid-cols-3 gap-gutter-sm">
        <div class="h-10 rounded-full skeleton"></div><div class="h-10 rounded-full skeleton"></div><div class="h-10 rounded-full skeleton"></div>
      </div>
      <div class="h-40 rounded-lg skeleton"></div>`,
  });
}

function bodyHTML(m, entry) {
  const status = entry?.status || null;
  const total = m.episodes || 0;
  const progress = entry?.progress || 0;
  const pct = total ? Math.min(100, (progress / total) * 100) : 0;
  const reminder = reminderFor(m.id);
  const nextAir = m.nextAiringEpisode;
  const streaming = (m.externalLinks || [])
    .filter((l) => l.site && l.url && (l.type === 'STREAMING' || /crunchyroll|netflix|hulu|prime video|disney\+?|hidive|youtube|bilibili|muse|iqiyi|tubi|retrocrush|wakanim|adn/i.test(l.site)))
    .filter((l, i, arr) => arr.findIndex((x) => x.site === l.site) === i)
    .slice(0, 3);
  const rank = (m.rankings || []).find((r) => r.type === 'RATED' && r.context === 'highest-rated') || (m.rankings || [])[0];
  const altTitles = [m.title?.english, m.title?.romaji, m.title?.native].filter(Boolean)
    .filter((t, i, arr) => arr.indexOf(t) === i).slice(1, 3);
  const schedule = reminderDateFor(m);

  return `
  <section aria-label="Anime overview" class="flex flex-col gap-gutter-md -mt-gutter-lg">
    <article class="relative w-full aspect-[3/4] rounded-xl bg-dark-background overflow-hidden flex flex-col justify-between p-gutter-md">
      <div class="absolute inset-0">
        ${art({
          src: m.coverImage?.extraLarge || m.coverImage?.large,
          alt: `${titleOf(m)} key visual`,
          title: titleOf(m),
          cls: 'w-full h-full',
          imgCls: 'w-full h-full object-cover',
          priority: true,
        })}
      </div>
      <div class="absolute inset-0" style="-webkit-mask-image: radial-gradient(ellipse 90% 90% at 50% 48%, #000 56%, transparent 100%); mask-image: radial-gradient(ellipse 90% 90% at 50% 48%, #000 56%, transparent 100%); background: linear-gradient(180deg, rgba(18,19,24,0.15) 0%, rgba(18,19,24,0.9) 100%);"></div>

      <div class="relative z-10 flex items-center justify-between gap-gutter-sm">
        ${rank ? `<span class="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-sm bg-dark-on-surface/90 text-dark-surface font-mono text-mono-md tabular-nums">#${rank.rank}</span>` : '<span></span>'}
        <span class="inline-flex items-center px-gutter-md py-gutter-xs rounded-sm bg-dark-surface-container-lowest/50 backdrop-blur-sm text-dark-on-surface border border-dark-outline-variant/50 font-mono text-mono-sm tabular-nums">
          ${m.popularity ? `${Math.round(m.popularity / 1000)}K Members` : 'AniList'}
        </span>
      </div>

      <div class="relative z-10 flex flex-col items-center gap-gutter-sm rounded-lg bg-dark-surface-container-lowest/35 backdrop-blur-sm border border-dark-on-surface/15 p-gutter-md">
        <span class="font-display text-display-lg text-dark-on-surface tabular-nums leading-none my-gutter-md inline-block origin-center" style="transform: scale(1.6);">${m.averageScore ? (m.averageScore / 10).toFixed(2) : '—'}</span>
        <h1 class="w-full text-center px-gutter-md py-gutter-xs rounded-sm bg-dark-on-surface/85 backdrop-blur-sm text-dark-surface font-headline text-headline-sm">${esc(titleOf(m))}</h1>
        <div class="w-full text-center px-gutter-md py-gutter-xs rounded-sm bg-dark-surface-container-lowest/40 backdrop-blur-sm border border-dark-on-surface/20">
          <span class="font-mono text-mono-sm text-dark-on-surface tabular-nums">${esc([m.season ? `${m.season.charAt(0)}${m.season.slice(1).toLowerCase()} ${m.seasonYear || ''}` : '', total ? `${total} Episodes` : ''].filter(Boolean).join(' · ') || 'Details')}</span>
        </div>
      </div>
    </article>

    ${altTitles.length ? `<p class="font-body text-body-sm text-dark-on-surface-variant text-center">${altTitles.map(esc).join(' · ')}</p>` : ''}

    <div class="flex items-center gap-gutter-sm">
      <div class="flex-1 h-1.5 rounded-full bg-dark-surface-container-highest overflow-hidden">
        <div class="progress-fill h-full bg-dark-primary-container" style="width: ${pct.toFixed(1)}%;"></div>
      </div>
      <span class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums shrink-0">${progress} / ${total || '?'} ep</span>
    </div>
  </section>

  <section aria-label="Watchlist actions" class="grid grid-cols-3 gap-gutter-sm items-stretch">
    <button id="status-btn" type="button" aria-haspopup="dialog" aria-expanded="false" class="tap h-full flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-full border font-label text-label-md transition-colors duration-state-change ${status ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container/70 backdrop-blur-md text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'}">
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">${status ? STATUS_ICON[status] : 'add'}</span>
      <span>${status ? STATUS_LABEL[status] : 'Add to List'}</span>
    </button>

    <button id="ep-btn" type="button" class="tap h-full flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-full bg-dark-surface-container/70 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/50 font-mono text-mono-sm tabular-nums hover:border-dark-primary/60">
      <span class="material-symbols-outlined text-[18px] text-dark-primary" aria-hidden="true">add</span>
      <span id="ep-label">${total && progress >= total ? 'Complete' : 'Log Ep'}</span>
    </button>

    <button id="remind-btn" type="button" aria-pressed="${Boolean(reminder)}" ${schedule ? '' : 'disabled title="No release date or airing time announced"'} class="tap h-full flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-full border font-label text-label-md transition-colors duration-state-change ${reminder ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container/70 backdrop-blur-md text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'} ${schedule ? '' : 'opacity-40 cursor-not-allowed'}">
      <span class="material-symbols-outlined text-[18px] ${reminder ? '' : 'text-dark-primary'}" ${reminder ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${reminder ? 'notifications_active' : 'notifications_none'}</span>
      <span>${reminder ? 'Saved' : 'Remind'}</span>
    </button>
  </section>

  ${nextAir ? `
  <section aria-label="Next episode" class="rounded-lg bg-dark-primary-container/15 border border-dark-primary/30 px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
    <span class="material-symbols-outlined text-body-lg text-dark-primary" aria-hidden="true">live_tv</span>
    <p class="font-body text-body-sm text-dark-on-surface">Episode ${nextAir.episode} airs in <span class="font-mono text-dark-primary tabular-nums">${esc(countdown(nextAir.timeUntilAiring))}</span></p>
  </section>` : ''}

  <section aria-label="Anime metadata" class="flex flex-col gap-gutter-sm">
    <h2 class="font-headline text-headline-md text-dark-on-surface">Information</h2>
    <div class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 p-gutter-md grid grid-cols-2 gap-gutter-md">
      <div class="flex flex-col gap-gutter-xs"><span class="font-mono text-label-sm text-dark-on-surface-variant">Studio</span><span class="font-headline text-headline-sm text-dark-on-surface">${esc(studioOf(m) || '—')}</span></div>
      <div class="flex flex-col gap-gutter-xs"><span class="font-mono text-label-sm text-dark-on-surface-variant">Release Date</span><span class="font-headline text-headline-sm text-dark-on-surface tabular-nums">${esc(releaseLabel(m.startDate) || 'TBA')}</span></div>
      <div class="flex flex-col gap-gutter-xs"><span class="font-mono text-label-sm text-dark-on-surface-variant">Format &amp; Source</span><span class="font-headline text-headline-sm text-dark-on-surface">${esc([formatLabel(m.format), m.source ? m.source.charAt(0) + m.source.slice(1).toLowerCase().replace(/_/g, ' ') : ''].filter(Boolean).join(' · ') || '—')}</span></div>
      <div class="flex flex-col gap-gutter-xs"><span class="font-mono text-label-sm text-dark-on-surface-variant">${streaming.length ? 'Streaming' : 'Status'}</span>${
        streaming.length
          ? `<div class="font-headline text-headline-sm text-dark-primary">${streaming.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="hover:underline">${esc(l.site)}</a>`).join('<span class="text-dark-on-surface-variant">, </span>')}</div>`
          : `<span class="font-headline text-headline-sm text-dark-on-surface">${esc((m.status || '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) || '—')}</span>`
      }</div>
    </div>
  </section>

  ${m.genres?.length ? `
  <section aria-label="Genres" class="flex flex-col gap-gutter-sm">
    <h2 class="font-headline text-headline-md text-dark-on-surface">Genres</h2>
    <div class="flex flex-wrap gap-gutter-sm">
      ${m.genres.map((g) => `<a href="/discover?genre=${encodeURIComponent(g)}" data-link class="px-gutter-md py-gutter-xs rounded-md bg-dark-surface-container/70 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/40 font-label text-label-md hover:border-dark-primary/60 transition-colors">${esc(g)}</a>`).join('')}
    </div>
  </section>` : ''}

  ${m.description ? `
  <section aria-label="Plot synopsis" class="flex flex-col gap-gutter-sm">
    <h2 class="font-headline text-headline-md text-dark-on-surface">Plot</h2>
    <p class="font-body text-body-md text-dark-on-surface-variant/90 text-pretty max-w-prose whitespace-pre-line">${esc(stripHtml(m.description))}</p>
  </section>` : ''}`;
}

export default {
  render(ctx) {
    const id = Number(ctx.params[0]);
    return {
      html: skeletonPage(),
      mount: async (root) => {
        const headerHost = root.querySelector('header');
        let m = null;

        try {
          m = await animeById(id);
        } catch (err) {
          if (err.status === 404) {
            root.outerHTML = notFoundMarkup(id);
            return;
          }
          root.outerHTML = shell({
            active: '',
            rootClass: 'detail-inter',
            backdrop: detailBackdrop(),
            header: pageHeader({ title: 'Anime', subtitle: `AniList #${id}`, back: previousPath() }),
            body: errorState(err.message),
          });
          document.querySelector('[data-retry]')?.addEventListener('click', () => ctx.refresh());
          return;
        }

        if (!m) {
          root.outerHTML = notFoundMarkup(id);
          return;
        }

        // Same artwork as the foreground poster, blurred behind the whole app container.
        const bgArt = root.querySelector('.detail-backdrop-art');
        const artSrc = m.coverImage?.extraLarge || m.coverImage?.large;
        if (bgArt && artSrc) bgArt.style.backgroundImage = `url("${artSrc}")`;

        headerHost.outerHTML = pageHeader({
          title: titleOf(m),
          subtitle: `ANILIST #${m.id}`,
          back: previousPath(),
          action: `<button type="button" id="share-btn" aria-label="Share anime" class="tap inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high/75 backdrop-blur-md text-dark-on-surface border border-dark-outline-variant/50 hover:border-dark-primary/60">
            <span class="material-symbols-outlined text-headline-md" aria-hidden="true">share</span>
          </button>`,
        });

        const main = root.querySelector('main');
        let firstPaint = true;
        const paint = () => {
          const entry = entryOf(m.id);
          main.innerHTML = bodyHTML(m, entry);
          if (firstPaint) {
            firstPaint = false;
            revealAfterSkeleton(main);
          }
          bind();
        };

        function bind() {
          root.querySelector('#share-btn')?.addEventListener('click', () => shareAnime(m));
          root.querySelector('#ep-btn')?.addEventListener('click', () => {
            const { entry, capped } = bumpProgress(m.id, m);
            if (capped) return toast('This anime is already complete');
            toast(entry.status === 'completed' ? 'Marked as completed' : `Episode ${entry.progress} logged`);
            paint();
          });
          root.querySelector('#remind-btn')?.addEventListener('click', () => {
            const existing = reminderFor(m.id);
            if (existing) {
              removeReminder(existing.id);
              toast('Reminder removed');
            } else {
              const when = reminderDateFor(m);
              if (!when) return;
              saveReminder({
                mediaId: m.id, title: titleOf(m), cover: m.coverImage?.large || '',
                studio: studioOf(m), date: when.date, time: when.time, timeKnown: when.timeKnown,
                mode: 'Premiere', offset: 'airing', episode: m.nextAiringEpisode?.episode || null,
              });
              toast(`Reminder set for ${when.caption || when.date}`);
            }
            paint();
          });
          root.querySelector('#status-btn')?.addEventListener('click', openStatusSheet);
        }

        function openStatusSheet() {
          const entry = entryOf(m.id);
          const sheet = document.createElement('div');
          sheet.className = 'fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm fade-in';
          sheet.setAttribute('role', 'dialog');
          sheet.setAttribute('aria-modal', 'true');
          sheet.setAttribute('aria-label', 'Choose watch status');
          sheet.innerHTML = `
            <div class="w-full max-w-md mb-0 rounded-t-xl bg-dark-surface-container/95 border-t border-dark-outline-variant/50 p-gutter-lg flex flex-col gap-gutter-sm">
              <div class="flex items-center justify-between"><h2 class="font-headline text-headline-sm text-dark-on-surface">Watch status</h2>
              <button type="button" data-close class="w-9 h-9 rounded-full bg-dark-surface-container-high text-dark-on-surface-variant flex items-center justify-center"><span class="material-symbols-outlined text-body-md">close</span></button></div>
              ${STATUSES.map((s) => `
                <button type="button" data-set-status="${s}" class="tap flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg border transition-colors ${entry?.status === s ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-low text-dark-on-surface border-dark-outline-variant/40'}">
                  <span class="material-symbols-outlined text-body-lg">${STATUS_ICON[s]}</span>
                  <span class="font-label text-label-lg">${STATUS_LABEL[s]}</span>
                </button>`).join('')}
              ${entry ? `<button type="button" data-remove-entry class="mt-gutter-xs font-label text-label-md text-dark-error py-gutter-xs">Remove from My List</button>` : ''}
            </div>`;
          document.body.appendChild(sheet);
          let escListener = null;
          const close = () => {
            sheet.remove();
            if (escListener) {
              document.removeEventListener('keydown', escListener);
              escListener = null;
            }
          };
          sheet.addEventListener('click', (e) => {
            if (e.target === sheet || e.target.closest('[data-close]')) return close();
            const btn = e.target.closest('[data-set-status]');
            if (btn) {
              const nextStatus = btn.dataset.setStatus;
              setStatus(m.id, nextStatus, m);
              close();
              paint();
              // Plan to Watch: offer a direct route into scheduling so the user
              // can choose whether and when to set a reminder (none is created automatically).
              if (nextStatus === 'plan') {
                navigate(`/schedule?anime=${m.id}`);
              } else {
                toast(`Moved to ${STATUS_LABEL[nextStatus]}`);
              }
              return;
            }
            if (e.target.closest('[data-remove-entry]')) {
              removeEntry(m.id);
              toast('Removed from My List');
              close();
              paint();
            }
          });
          escListener = (e) => { if (e.key === 'Escape') close(); };
          document.addEventListener('keydown', escListener);
        }

        paint();
      },
    };
  },
};

function notFoundMarkup(id) {
  return shell({
    active: '',
    rootClass: 'detail-inter',
    backdrop: detailBackdrop(),
    header: pageHeader({ title: 'Not found', subtitle: `AniList #${id}`, back: previousPath() }),
    body: `<div class="flex flex-col items-center gap-gutter-md py-section text-center">
      <span class="material-symbols-outlined text-display-lg text-dark-primary/70" aria-hidden="true">search_off</span>
      <h2 class="font-headline text-headline-sm text-dark-on-surface">Anime #${escapeHtmlId(id)} not found</h2>
      <p class="font-body text-body-md text-dark-on-surface-variant max-w-[38ch]">AniList has no anime with this id. It may have been removed or merged.</p>
      <a href="/discover" data-link class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">Back to Discover</a>
    </div>`,
  });
}

const escapeHtmlId = (id) => String(Number(id) || '').replace(/[^0-9]/g, '');

function previousPath() {
  // The router stores where the user came from; a fresh deep link has none.
  const from = history.state?.from;
  if (from && typeof from === 'string' && from.startsWith('/') && !from.startsWith('/anime/')) return from;
  return '/discover';
}
