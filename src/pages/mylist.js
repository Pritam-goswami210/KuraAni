// PAGE 2 — My List. Local library, status/media filters, search, sort, progress.
import { shell, brandHeader, libraryRow, emptyState, toast } from '../ui.js';
import { entriesArray, state, setPref, bumpProgress, removeEntry, isAuthed } from '../store.js';
import { STATUS_LABEL, titleOf, studioOf, debounce } from '../lib.js';
import { sortByWatchStatus } from '../list-order.js';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'watching', label: 'Watching' },
  { key: 'plan', label: 'Plan to Watch' },
  { key: 'completed', label: 'Completed' },
  { key: 'hold', label: 'On Hold' },
  { key: 'dropped', label: 'Dropped' },
];

const SORTS = [
  { key: 'updated', label: 'Recently updated' },
  { key: 'title', label: 'Title A–Z' },
  { key: 'score', label: 'AniList score' },
  { key: 'progress', label: 'Progress' },
];
const PROGRESS_FILTERS = [
  { key: 'all', label: 'All progress' },
  { key: 'progress', label: 'In progress' },
  { key: 'none', label: 'Not started' },
  { key: 'done', label: 'Finished' },
];

export default {
  render() {
    const status = state.prefs.status || 'all';
    const mediaType = state.prefs.mediaType === 'movies' ? 'movies' : 'anime';
    const html = shell({
      active: 'my-list',
      header: brandHeader(),
      mainClass: 'px-0 pt-0',
      body: `
      <div class="relative z-10 border-b border-dark-outline-variant/40 bg-dark-surface-container-low/65 backdrop-blur-md">
        <div class="flex items-center overflow-x-auto no-scrollbar px-page-margin gap-gutter-lg" role="tablist" aria-label="Library status">
          ${TABS.map((t) => `
          <button type="button" role="tab" aria-selected="${t.key === status}" data-status="${t.key}" class="status-tab shrink-0 py-gutter-md border-b-2 whitespace-nowrap font-label text-label-lg ${t.key === status ? 'border-dark-primary text-dark-primary' : 'border-transparent text-dark-on-surface-variant hover:text-dark-on-surface'}">
            ${t.label}
          </button>`).join('')}
        </div>
      </div>

      <div class="px-page-margin pt-gutter-md flex flex-col gap-gutter-md">
        <section aria-label="List controls" class="flex flex-col gap-gutter-sm">
          <div class="flex items-center justify-between gap-gutter-sm">
            <label class="sr-only" for="format-filter">Filter by format</label>
            <div class="inline-flex items-center gap-gutter-xs text-dark-primary font-label text-label-lg">
              <select id="format-filter" class="bg-transparent border-none p-0 pr-6 text-dark-primary font-label text-label-lg focus:ring-0 cursor-pointer">
                <option class="bg-dark-surface-container" value="all">All formats</option>
                <option class="bg-dark-surface-container" value="TV">TV</option>
                <option class="bg-dark-surface-container" value="MOVIE">Movies</option>
                <option class="bg-dark-surface-container" value="OVA">OVA</option>
                <option class="bg-dark-surface-container" value="ONA">ONA</option>
                <option class="bg-dark-surface-container" value="SPECIAL">Special</option>
              </select>
            </div>

            <div class="inline-flex items-center p-gutter-xs rounded-md bg-dark-surface-container-high/75 backdrop-blur-md border border-dark-outline-variant/40" role="group" aria-label="Library media type">
              <button type="button" data-media="anime" aria-pressed="${mediaType === 'anime'}" class="media-toggle px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ${mediaType === 'anime' ? 'bg-dark-primary-container text-dark-on-primary-container' : 'text-dark-on-surface-variant hover:text-dark-on-surface'}">Anime</button>
              <button type="button" data-media="movies" aria-pressed="${mediaType === 'movies'}" class="media-toggle px-gutter-md py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ${mediaType === 'movies' ? 'bg-dark-primary-container text-dark-on-primary-container' : 'text-dark-on-surface-variant hover:text-dark-on-surface'}">Movies</button>
            </div>

            <div class="flex items-center gap-gutter-xs">
              <button type="button" id="sort-btn" aria-label="Sort library: recently updated" class="inline-flex items-center justify-center w-9 h-9 rounded-full text-dark-on-surface hover:bg-dark-surface-container-high/75 transition-colors duration-state-change">
                <span class="material-symbols-outlined text-headline-md" aria-hidden="true">sort</span>
              </button>
              <button type="button" id="filter-btn" aria-label="Filter progress: all" class="inline-flex items-center justify-center w-9 h-9 rounded-full text-dark-on-surface hover:bg-dark-surface-container-high/75 transition-colors duration-state-change">
                <span class="material-symbols-outlined text-headline-md" aria-hidden="true">tune</span>
              </button>
              <button type="button" id="search-btn" aria-label="Search within My List" class="inline-flex items-center justify-center w-9 h-9 rounded-full text-dark-on-surface hover:bg-dark-surface-container-high/75 transition-colors duration-state-change">
                <span class="material-symbols-outlined text-headline-md" aria-hidden="true">search</span>
              </button>
            </div>
          </div>

          <form id="list-search-form" role="search" onsubmit="event.preventDefault();" class="hidden w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full bg-dark-surface-container-high/75 backdrop-blur-md border border-dark-outline-variant/50 focus-within:border-dark-primary">
            <span class="material-symbols-outlined text-body-lg text-dark-on-surface-variant" aria-hidden="true">search</span>
            <input id="list-search-input" type="search" aria-label="Search My List by title or studio" placeholder="Search My List by title or studio..." class="w-full bg-transparent border-0 p-0 text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0">
          </form>
        </section>

        <section aria-label="Personal anime library">
          <h1 class="sr-only">My List Personal Anime Library</h1>
          <div id="library-grid" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 overflow-hidden"></div>
        </section>
      </div>`,
    });
    return { html, mount };
  },
};

function mount(root) {
  const grid = root.querySelector('#library-grid');
  const searchForm = root.querySelector('#list-search-form');
  const searchInput = root.querySelector('#list-search-input');
  const formatSelect = root.querySelector('#format-filter');

  let tab = state.prefs.status || 'all';
  let mediaType = state.prefs.mediaType || 'anime';
  let sort = state.prefs.sort || 'updated';
  let progressFilter = 'all';
  let query = '';
  let format = 'all';

  function visible() {
    let list = entriesArray();
    if (tab !== 'all') list = list.filter((e) => e.status === tab);
    if (mediaType === 'anime') list = list.filter((e) => e.media?.format !== 'MOVIE');
    else list = list.filter((e) => e.media?.format === 'MOVIE');
    if (format !== 'all') list = list.filter((e) => e.media?.format === format);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter((e) =>
        `${titleOf(e.media)} ${studioOf(e.media)}`.toLowerCase().includes(q));
    }
    if (progressFilter === 'progress') list = list.filter((e) => e.progress > 0 && e.status !== 'completed');
    if (progressFilter === 'none') list = list.filter((e) => e.progress === 0);
    if (progressFilter === 'done') list = list.filter((e) => e.status === 'completed');

    const by = {
      updated: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
      title: (a, b) => titleOf(a.media).localeCompare(titleOf(b.media)),
      score: (a, b) => (b.media?.averageScore || 0) - (a.media?.averageScore || 0),
      progress: (a, b) => (b.media?.episodes ? b.progress / b.media.episodes : 0) - (a.media?.episodes ? a.progress / a.media.episodes : 0),
    }[sort];
    // Automatic watch-status order applies to Anime and Movies alike;
    // the selected sort button only orders entries inside each status group.
    return sortByWatchStatus(list, by);
  }

  function paint() {
    const list = visible();
    if (!list.length) {
      grid.innerHTML = emptyState({
        icon: isAuthed() ? 'auto_stories' : 'bookmark_add',
        title: entriesArray().length ? 'Nothing matches this filter' : 'Your list is empty',
        body: entriesArray().length
          ? 'Try a different status, format or search term.'
          : 'Save anime from Discover and they will show up here.',
        action: `<a href="/discover" data-link class="mt-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">Browse anime</a>`,
      });
      return;
    }
    grid.innerHTML = list.map(libraryRow).join('');
  }

  // Tabs
  root.querySelectorAll('.status-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      tab = btn.dataset.status;
      setPref('status', tab);
      root.querySelectorAll('.status-tab').forEach((b) => {
        const on = b === btn;
        b.setAttribute('aria-selected', String(on));
        b.classList.toggle('border-dark-primary', on);
        b.classList.toggle('text-dark-primary', on);
        b.classList.toggle('border-transparent', !on);
        b.classList.toggle('text-dark-on-surface-variant', !on);
      });
      paint();
    });
  });

  // Anime / Movies
  root.querySelectorAll('.media-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      mediaType = btn.dataset.media;
      setPref('mediaType', mediaType);
      root.querySelectorAll('.media-toggle').forEach((b) => {
        const on = b.dataset.media === mediaType;
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('bg-dark-primary-container', on);
        b.classList.toggle('text-dark-on-primary-container', on);
        b.classList.toggle('text-dark-on-surface-variant', !on);
      });
      paint();
    });
  });

  formatSelect.addEventListener('change', () => {
    format = formatSelect.value;
    paint();
  });

  // Sort / filter / search
  root.querySelector('#sort-btn').addEventListener('click', () => {
    const i = (SORTS.findIndex((s) => s.key === sort) + 1) % SORTS.length;
    sort = SORTS[i].key;
    setPref('sort', sort);
    const btn = root.querySelector('#sort-btn');
    btn.setAttribute('aria-label', `Sort library: ${SORTS[i].label.toLowerCase()}`);
    toast(`Sorted by ${SORTS[i].label.toLowerCase()}`);
    paint();
  });

  root.querySelector('#filter-btn').addEventListener('click', () => {
    const i = (PROGRESS_FILTERS.findIndex((f) => f.key === progressFilter) + 1) % PROGRESS_FILTERS.length;
    progressFilter = PROGRESS_FILTERS[i].key;
    root.querySelector('#filter-btn').setAttribute('aria-label', `Filter progress: ${PROGRESS_FILTERS[i].label.toLowerCase()}`);
    toast(PROGRESS_FILTERS[i].label);
    paint();
  });

  root.querySelector('#search-btn').addEventListener('click', () => {
    searchForm.classList.toggle('hidden');
    if (!searchForm.classList.contains('hidden')) searchInput.focus();
  });

  searchInput.addEventListener('input', debounce(() => {
    query = searchInput.value.trim();
    paint();
  }, 200));

  // +1 episode / remove from list
  grid.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-remove]');
    if (removeBtn) {
      const id = Number(removeBtn.dataset.remove);
      const entry = state.entries[id];
      removeEntry(id);
      if (entry) toast(`${titleOf(entry.media)} removed from My List`);
      paint();
      return;
    }
    const btn = e.target.closest('[data-ep]');
    if (!btn) return;
    const id = Number(btn.dataset.ep);
    const before = state.entries[id];
    const { entry, capped } = bumpProgress(id);
    if (!entry) return;
    if (capped) {
      toast('This anime is already complete');
      return;
    }
    toast(`${titleOf(entry.media)} — episode ${entry.progress} logged`);
    if (before?.status !== entry.status && entry.status === 'completed') {
      toast(`${titleOf(entry.media)} marked completed`);
    }
    paint();
  });

  paint();
}
