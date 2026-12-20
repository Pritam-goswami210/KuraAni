// PAGE 1 — Discover. Search, category filters, seasonal spotlight, trending, upcoming preview, genres.
import { browse, searchAnime } from '../api/anilist.js';
import {
  currentSeason, nextSeason, seasonLabel, titleOf, studioOf, posterOf,
  esc, debounce, formatLabel, countdown, releaseLabel,
} from '../lib.js';
import { shell, brandHeader, animeCard, spotlightCard, art, skeletonGrid, errorState, emptyState, toast, shareAnime, revealAfterSkeleton } from '../ui.js';
import { state, upsertEntry, removeEntry, saveReminder, removeReminder, reminderFor } from '../store.js';

const GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Mystery', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller'];

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'live-tv', label: 'Live TV', icon: 'live_tv' },
  { key: 'movies', label: 'Movies', icon: 'movie' },
  { key: 'public', label: 'Public', icon: 'public' },
  { key: 'video-library', label: 'Video Library', icon: 'video_library' },
];

function categoryQuery(key) {
  const now = currentSeason();
  switch (key) {
    case 'live-tv': return { format: 'TV', status: 'RELEASING', sort: ['POPULARITY_DESC'], perPage: 12 };
    case 'movies': return { format: 'MOVIE', sort: ['POPULARITY_DESC'], perPage: 12 };
    case 'public': return { season: now.season, seasonYear: now.year, sort: ['POPULARITY_DESC'], perPage: 12 };
    case 'video-library': return { formats: ['OVA', 'ONA', 'SPECIAL'], sort: ['POPULARITY_DESC'], perPage: 12 };
    default: return { sort: ['SCORE_DESC', 'POPULARITY_DESC'], perPage: 8 };
  }
}

/** Reminder date for a media: real airing time > start date > nothing (never invented). */
export function reminderDateFor(m) {
  const air = m.nextAiringEpisode;
  if (air?.airingAt) {
    const d = new Date(air.airingAt * 1000);
    return {
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      timeKnown: true,
      caption: countdown(air.timeUntilAiring),
    };
  }
  const s = m.startDate;
  if (s?.year && s?.month) {
    return {
      date: `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day || 1).padStart(2, '0')}`,
      time: '00:00',
      timeKnown: false,
      caption: releaseLabel(s),
    };
  }
  return null;
}

export function makePremiereReminder(m) {
  const when = reminderDateFor(m);
  if (!when) return null;
  return saveReminder({
    mediaId: m.id,
    title: titleOf(m),
    cover: posterOf(m),
    studio: studioOf(m),
    date: when.date,
    time: when.time,
    timeKnown: when.timeKnown,
    mode: 'Premiere',
    offset: 'airing',
    episode: null,
  });
}

export default {
  render(ctx) {
    const now = currentSeason();
    const genre = ctx.query.genre || '';
    const html = shell({
      active: 'discover',
      header: brandHeader(),
      body: `
      <section aria-label="Search anime" class="flex flex-col gap-gutter-sm">
        <form id="discover-search-form" role="search" onsubmit="event.preventDefault();" class="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full bg-dark-surface-container-high/75 backdrop-blur-md border border-dark-outline-variant/50 focus-within:border-dark-primary">
          <span class="material-symbols-outlined text-body-lg text-dark-on-surface-variant" aria-hidden="true">search</span>
          <input id="discover-search" type="search" autocomplete="off" aria-label="Search anime, studios, or authors" placeholder="Search anime, studio, or author..." class="w-full bg-transparent border-0 p-0 text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0">
          <button type="submit" aria-label="Filter search results" class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-dark-surface-container-highest/80 text-dark-primary hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors duration-state-change">
            <span class="material-symbols-outlined text-body-md" aria-hidden="true">tune</span>
          </button>
        </form>
        <div id="search-panel" class="hidden rounded-lg bg-dark-surface-container-low/95 backdrop-blur-md border border-dark-outline-variant/50 divide-y divide-dark-outline-variant/30 max-h-[420px] overflow-y-auto no-scrollbar" role="region" aria-live="polite" aria-label="Search results"></div>
      </section>

      <section aria-label="Media categories" class="flex flex-col gap-gutter-sm">
        <div class="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs" role="tablist" aria-label="Discover categories">
          ${CATEGORIES.map((c) => `
          <button type="button" data-category="${c.key}" aria-pressed="${c.key === 'all'}" class="category-chip shrink-0 inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors duration-state-change ${c.key === 'all' ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-high/75 backdrop-blur-md text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'}">
            ${c.icon ? `<span class="material-symbols-outlined text-body-md text-dark-primary" aria-hidden="true">${c.icon}</span>` : ''}
            <span>${c.label}</span>
          </button>`).join('')}
        </div>
      </section>

      <section aria-label="Featured anime spotlight" class="flex flex-col gap-gutter-sm">
        <div class="flex items-baseline justify-between">
          <h1 class="font-headline text-headline-md text-dark-on-surface">Seasonal Spotlight</h1>
          <span class="font-mono text-mono-sm text-dark-primary tabular-nums" id="spotlight-count">${seasonLabel(now.season, now.year).toUpperCase()}</span>
        </div>
        <div id="spotlight-carousel" class="-mx-page-margin px-page-margin flex items-center gap-gutter-sm overflow-x-auto snap-x snap-mandatory no-scrollbar py-gutter-xs" role="region" aria-label="Seasonal spotlight carousel">
          <div class="shrink-0 w-[264px]"><div class="w-full aspect-square rounded-xl skeleton"></div></div>
          <div class="shrink-0 w-[264px]"><div class="w-full aspect-square rounded-xl skeleton"></div></div>
        </div>
      </section>

      <section aria-label="Trending and popular anime" class="flex flex-col gap-gutter-md">
        <div class="flex items-baseline justify-between">
          <h2 class="font-headline text-headline-md text-dark-on-surface" id="grid-title">Trending &amp; Popular</h2>
          <button type="button" id="view-all" class="font-label text-label-md text-dark-primary hover:underline">View All</button>
        </div>
        <div id="media-grid">${skeletonGrid(4)}</div>
      </section>

      <section aria-label="Upcoming anime releases" class="flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between">
          <h2 class="font-headline text-headline-md text-dark-on-surface">Upcoming Releases</h2>
          <a href="/upcoming" data-link class="font-label text-label-md text-dark-primary hover:underline">Schedule</a>
        </div>
        <div id="upcoming-preview" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 divide-y divide-dark-outline-variant/30">
          <div class="p-gutter-md"><div class="h-14 rounded skeleton"></div></div>
          <div class="p-gutter-md"><div class="h-14 rounded skeleton"></div></div>
        </div>
      </section>

      <section aria-label="Discover by genre" class="flex flex-col gap-gutter-sm">
        <h2 class="font-headline text-headline-md text-dark-on-surface">Browse by Genre</h2>
        <div class="flex flex-wrap gap-gutter-sm">
          ${GENRES.map((g) => `
          <a href="/discover?genre=${encodeURIComponent(g)}" data-link class="px-gutter-md py-gutter-xs rounded-md border font-label text-label-md transition-colors duration-state-change ${g === genre ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container text-dark-on-surface border-dark-outline-variant/40 hover:border-dark-primary/60'}">${g}</a>`).join('')}
        </div>
      </section>`,
    });

    return { html, mount: (root) => mount(root, ctx) };
  },
};

async function mount(root, ctx) {
  const grid = root.querySelector('#media-grid');
  const gridTitle = root.querySelector('#grid-title');
  const viewAll = root.querySelector('#view-all');
  const carousel = root.querySelector('#spotlight-carousel');
  const spotlightCount = root.querySelector('#spotlight-count');
  const upcoming = root.querySelector('#upcoming-preview');
  const genre = ctx.query.genre || '';

  const seasonalMedia = new Map();
  const upcomingMedia = new Map();
  let category = 'all';
  let expanded = false;

  // ── Trending grid ──────────────────────────────────────────────────────
  let gridSeq = 0;
  const loadGrid = async () => {
    const seq = ++gridSeq;
    grid.innerHTML = skeletonGrid(4);
    if (genre) gridTitle.textContent = `${genre} anime`;
    else if (category !== 'all') gridTitle.textContent = CATEGORIES.find((c) => c.key === category).label;
    else gridTitle.textContent = 'Trending & Popular';
    try {
      const q = categoryQuery(category);
      const page = await browse({ ...q, genre: genre || null, perPage: expanded ? 20 : q.perPage });
      if (seq !== gridSeq) return; // a newer filter/search replaced this one while loading
      grid.innerHTML = page.media.length
        ? `<div class="grid grid-cols-2 gap-gutter-md items-stretch">${page.media.map(animeCard).join('')}</div>`
        : emptyState({ icon: 'filter_alt_off', title: 'No anime found', body: 'Nothing matches this filter right now.' });
      revealAfterSkeleton(grid);
      viewAll.classList.toggle('hidden', category !== 'all' || Boolean(genre) || expanded);
    } catch (err) {
      if (seq !== gridSeq) return;
      grid.innerHTML = errorState(err.message);
      revealAfterSkeleton(grid);
      grid.querySelector('[data-retry]')?.addEventListener('click', loadGrid);
    }
  };

  viewAll?.addEventListener('click', () => {
    expanded = true;
    loadGrid();
  });

  root.querySelectorAll('[data-category]').forEach((chip) => {
    chip.addEventListener('click', () => {
      category = chip.dataset.category;
      root.querySelectorAll('[data-category]').forEach((c) => {
        const on = c === chip;
        c.setAttribute('aria-pressed', String(on));
        c.classList.toggle('bg-dark-primary-container', on);
        c.classList.toggle('text-dark-on-primary-container', on);
        c.classList.toggle('border-dark-primary/40', on);
        c.classList.toggle('bg-dark-surface-container-high/75', !on);
        c.classList.toggle('text-dark-on-surface', !on);
        c.classList.toggle('border-dark-outline-variant/50', !on);
      });
      loadGrid();
    });
  });

  // ── Search ─────────────────────────────────────────────────────────────
  const input = root.querySelector('#discover-search');
  const panel = root.querySelector('#search-panel');

  function renderResults(items, term) {
    panel.dataset.filled = '1';
    panel.classList.remove('hidden');
    panel.innerHTML = items.length
      ? items.map((m) => `
      <a href="/anime/${m.id}" data-link class="flex items-center gap-gutter-md p-gutter-sm hover:bg-dark-surface-container-high/60 transition-colors">
        ${art({ src: posterOf(m), alt: '', title: titleOf(m), cls: 'w-10 h-14 rounded-sm shrink-0' })}
        <div class="min-w-0 flex-1">
          <p class="font-headline text-headline-sm text-dark-on-surface truncate">${esc(titleOf(m))}</p>
          <p class="font-body text-body-sm text-dark-on-surface-variant truncate">${esc([m.seasonYear, formatLabel(m.format), studioOf(m)].filter(Boolean).join(' · '))}</p>
        </div>
        <span class="font-mono text-mono-sm text-dark-primary shrink-0">${m.averageScore ? (m.averageScore / 10).toFixed(1) : '—'}</span>
      </a>`).join('')
      : emptyState({ icon: 'search_off', title: 'No results', body: `Nothing found for "${term}".` });
    revealAfterSkeleton(panel);
  }

  let searchSeq = 0;
  async function loadSearch(term) {
    if (!term || term.length < 2) {
      panel.classList.add('hidden');
      return;
    }
    const seq = ++searchSeq;
    panel.classList.remove('hidden');
    panel.innerHTML = `<div class="p-gutter-md flex flex-col gap-gutter-sm"><div class="h-4 w-1/2 rounded skeleton"></div><div class="h-4 w-2/3 rounded skeleton"></div></div>`;
    try {
      const items = await searchAnime(term);
      if (seq === searchSeq) renderResults(items, term);
    } catch (err) {
      if (seq === searchSeq) panel.innerHTML = errorState(err.message);
    }
  }

  root.querySelector('#discover-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    input.focus();
    loadSearch(input.value.trim());
  });
  input.addEventListener('input', debounce(() => loadSearch(input.value.trim()), 350));
  // Scoped to the mount root so listeners don't accumulate across navigations.
  root.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== input) panel.classList.add('hidden');
  });

  // ── Seasonal spotlight ─────────────────────────────────────────────────
  let spotSeq = 0;
  (async () => {
    const seq = ++spotSeq;
    const now = currentSeason();
    try {
      const page = await browse({ season: now.season, seasonYear: now.year, sort: ['POPULARITY_DESC'], perPage: 20 });
      if (seq !== spotSeq) return;
      page.media.forEach((m) => seasonalMedia.set(m.id, m));
      carousel.innerHTML = page.media.length
        ? page.media.map((m, i) => spotlightCard(m, i)).join('')
        : emptyState({ icon: 'movie_off', title: 'No seasonal anime yet', body: 'AniList has no entries for this season.' });
      revealAfterSkeleton(carousel);
      carousel.scrollLeft = 0;
      spotlightScale(carousel);
      if (spotlightCount) spotlightCount.textContent = `${seasonLabel(now.season, now.year).toUpperCase()} · ${page.media.length} new`;
    } catch (err) {
      if (seq !== spotSeq) return;
      carousel.innerHTML = errorState(err.message);
    }
  })();

  // ── Upcoming preview ───────────────────────────────────────────────────
  let upcSeq = 0;
  (async () => {
    const seq = ++upcSeq;
    const nx = nextSeason(currentSeason().season, currentSeason().year);
    try {
      const page = await browse({ season: nx.season, seasonYear: nx.year, status: 'NOT_YET_RELEASED', sort: ['POPULARITY_DESC'], perPage: 3 });
      if (seq !== upcSeq) return;
      const items = page.media.filter(Boolean);
      items.forEach((m) => upcomingMedia.set(m.id, m));
      if (!items.length) {
        upcoming.innerHTML = emptyState({ icon: 'event_busy', title: 'No upcoming releases', body: `${seasonLabel(nx.season, nx.year)} has no announced titles yet.` });
        revealAfterSkeleton(upcoming);
        return;
      }
      upcoming.innerHTML = items.map((m) => {
        const schedule = reminderDateFor(m);
        const saved = reminderFor(m.id);
        return `
        <article class="p-gutter-md flex items-center justify-between gap-gutter-md">
          <a href="/anime/${m.id}" data-link class="flex flex-col gap-gutter-xs min-w-0">
            <div class="flex items-center gap-gutter-sm">
              <span class="font-mono text-mono-sm ${schedule ? 'text-warning' : 'text-dark-on-surface-variant'} bg-dark-surface-container-lowest px-gutter-sm py-gutter-xs rounded-sm tabular-nums">${esc(!schedule ? 'DATE TBA' : m.nextAiringEpisode ? schedule.caption : 'ANNOUNCED')}</span>
              <span class="font-body text-body-sm text-dark-on-surface-variant truncate">${esc([releaseLabel(m.startDate), studioOf(m)].filter(Boolean).join(' · ') || 'Studio TBA')}</span>
            </div>
            <h3 class="font-headline text-headline-sm text-dark-on-surface truncate">${esc(titleOf(m))}</h3>
          </a>
          <button type="button" data-remind="${m.id}" aria-pressed="${Boolean(saved)}" ${schedule ? '' : 'disabled title="Release date not announced"'} class="tap shrink-0 inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors duration-state-change ${saved ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-high text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'} ${schedule ? '' : 'opacity-40 cursor-not-allowed'}">
            <span class="material-symbols-outlined text-body-md ${saved ? '' : 'text-dark-primary'}" ${saved ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${saved ? 'notifications_active' : 'notifications_none'}</span>
            <span>${saved ? 'Saved' : 'Remind Me'}</span>
          </button>
        </article>`;
      }).join('');
      revealAfterSkeleton(upcoming);
    } catch (err) {
      upcoming.innerHTML = errorState(err.message);
      revealAfterSkeleton(upcoming);
    }
  })();

  // ── Actions ────────────────────────────────────────────────────────────
  root.addEventListener('click', (e) => {
    const bm = e.target.closest('[data-bookmark]');
    if (bm) {
      const id = Number(bm.dataset.bookmark);
      const media = seasonalMedia.get(id);
      if (state.entries[id]) {
        removeEntry(id);
        toast('Removed from your list');
      } else if (media) {
        upsertEntry(media, { status: 'plan' });
        toast('Saved to Plan to Watch');
      }
      const saved = Boolean(state.entries[id]);
      bm.setAttribute('aria-pressed', String(saved));
      bm.className = `tap inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors duration-state-change ${saved ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-lowest/85 backdrop-blur-md text-dark-on-surface border-dark-outline-variant/40 hover:border-dark-primary/60'}`;
      bm.innerHTML = `<span class="material-symbols-outlined text-body-md" ${saved ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${saved ? 'bookmark' : 'bookmark_border'}</span>`;
      return;
    }

    const share = e.target.closest('[data-share]');
    if (share) {
      const media = seasonalMedia.get(Number(share.dataset.share));
      if (media) shareAnime(media);
      return;
    }

    const remind = e.target.closest('[data-remind]');
    if (remind && !remind.disabled) {
      const id = Number(remind.dataset.remind);
      const media = upcomingMedia.get(id);
      const existing = reminderFor(id);
      if (existing) {
        removeReminder(existing.id);
        toast('Reminder removed');
      } else if (media && makePremiereReminder(media)) {
        toast('Reminder added to Schedule');
      }
      const saved = Boolean(reminderFor(id));
      remind.setAttribute('aria-pressed', String(saved));
      remind.className = `tap shrink-0 inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors duration-state-change ${saved ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container-high text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'}`;
      remind.innerHTML = `<span class="material-symbols-outlined text-body-md ${saved ? '' : 'text-dark-primary'}" ${saved ? 'style="font-variation-settings: \'FILL\' 1;"' : ''} aria-hidden="true">${saved ? 'notifications_active' : 'notifications_none'}</span><span>${saved ? 'Saved' : 'Remind Me'}</span>`;
    }
  });

  loadGrid();
}

function spotlightScale(carousel) {
  const cards = Array.from(carousel.querySelectorAll('.spotlight-card'));
  if (!cards.length) return;
  // Derive geometry once from layout (offsetLeft/offsetWidth ignore transforms),
  // then compute distance from scroll position per frame — no per-card layout reads.
  const start = cards[0].offsetLeft;
  const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : cards[0].offsetWidth + 8;
  const halfW = cards[0].offsetWidth / 2;
  const range = cards[0].offsetWidth + 12;
  let raf = null;
  const update = () => {
    raf = null;
    const centerX = carousel.scrollLeft + carousel.clientWidth / 2;
    cards.forEach((card, i) => {
      const dist = Math.abs(centerX - (start + i * step + halfW));
      const t = Math.min(1, dist / range);
      card.style.transform = `scale(${1 - t * 0.16})`;
      card.style.opacity = String(1 - t * 0.28);
    });
  };
  carousel.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  update();
}
