// PAGE 4 — Upcoming Releases. Season/year driven by the API, never hardcoded.
import { browse } from '../api/anilist.js';
import { currentSeason, nextSeason, seasonLabel, titleOf, studioOf, formatLabel, releaseLabel, countdown, esc } from '../lib.js';
import { shell, brandHeader, bannerCard, skeletonBanner, errorState, emptyState, toast, revealAfterSkeleton } from '../ui.js';
import { makePremiereReminder, reminderDateFor } from './discover.js';
import { reminderFor, removeReminder } from '../store.js';

function seasonOptions() {
  const out = [{ key: 'all', label: 'All Seasons' }];
  // Start from the next season after current so only upcoming seasons are shown.
  let s = nextSeason(currentSeason().season, currentSeason().year);
  for (let i = 0; i < 4; i++) {
    out.push({ key: `${s.season}-${s.year}`, label: seasonLabel(s.season, s.year), season: s.season, year: s.year });
    s = nextSeason(s.season, s.year);
  }
  return out;
}

const MONTH_NAMES = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

function metaFor(m) {
  const when = reminderDateFor(m);
  const air = m.nextAiringEpisode;
  const captionBits = [];
  if (air?.timeUntilAiring) captionBits.push(countdown(air.timeUntilAiring));
  else if (when) captionBits.push(when.caption);
  if (studioOf(m)) captionBits.push(studioOf(m));
  return {
    caption: captionBits.join(' · ') || 'DATE TBA',
    month: m.startDate?.month ? MONTH_NAMES[m.startDate.month - 1] : '',
    tag: (formatLabel(m.format) || 'Anime').toUpperCase(),
    season: m.season ? m.season.toLowerCase() : '',
    reminder: reminderFor(m.id),
    remindable: Boolean(when),
  };
}

export default {
  render() {
    const opts = seasonOptions();
    const years = [...new Set(opts.filter((o) => o.year).map((o) => o.year))];
    const html = shell({
      active: 'upcoming',
      header: brandHeader(),
      body: `
      <section aria-label="Upcoming seasons" class="flex flex-col gap-gutter-sm">
        <div class="flex items-center justify-between">
          <h1 class="font-headline text-headline-lg text-dark-on-surface">Upcoming</h1>
          <span class="font-mono text-mono-sm text-dark-primary tabular-nums">${years.join('–')} LINEUP</span>
        </div>
        <div class="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs" role="tablist" aria-label="Filter by season">
          ${opts.map((o) => `
          <button type="button" data-season="${o.key}" aria-pressed="${o.key === 'all'}" class="season-chip shrink-0 px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors duration-state-change ${o.key === 'all' ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40' : 'bg-dark-surface-container text-dark-on-surface border-dark-outline-variant/50 hover:border-dark-primary/60'}">${o.label}</button>`).join('')}
        </div>
      </section>

      <section aria-label="Upcoming anime releases" class="flex flex-col gap-gutter-sm" id="upcoming-feed">
        ${skeletonBanner()}${skeletonBanner()}${skeletonBanner()}
      </section>`,
    });
    return { html, mount };
  },
};

function mount(root) {
  const feed = root.querySelector('#upcoming-feed');
  const opts = seasonOptions();
  const mediaById = new Map();
  let selected = 'all';
  let loadSeq = 0;

  async function load(key) {
    const seq = ++loadSeq;
    selected = key;
    feed.innerHTML = `${skeletonBanner()}${skeletonBanner()}${skeletonBanner()}`;
    try {
      let items;
      if (key === 'all') {
        const targets = opts.filter((o) => o.season);
        const pages = await Promise.all(
          targets.map((o) => browse({ season: o.season, seasonYear: o.year, status: 'NOT_YET_RELEASED', sort: ['POPULARITY_DESC'], perPage: 8 }).catch(() => ({ media: [] }))),
        );
        items = pages.flatMap((p) => p.media || []);
        const seen = new Set();
        items = items.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
        items.sort((a, b) => (a.startDate?.year || 9999) - (b.startDate?.year || 9999) || (a.startDate?.month || 13) - (b.startDate?.month || 13) || (b.popularity || 0) - (a.popularity || 0));
      } else {
        const o = opts.find((x) => x.key === key);
        const page = await browse({ season: o.season, seasonYear: o.year, status: 'NOT_YET_RELEASED', sort: ['POPULARITY_DESC'], perPage: 20 });
        items = page.media;
      }

      if (seq !== loadSeq) return; // a newer season chip replaced this load while fetching
      mediaById.clear();
      items.forEach((m) => mediaById.set(m.id, m));

      if (!items.length) {
        feed.innerHTML = emptyState({ icon: 'event_busy', title: 'Nothing announced yet', body: 'AniList has no unreleased anime for this season.' });
        revealAfterSkeleton(feed);
        return;
      }
      feed.innerHTML = items.map((m, i) => bannerCard(m, metaFor(m), i === 0)).join('');
      revealAfterSkeleton(feed);
    } catch (err) {
      if (seq !== loadSeq) return;
      feed.innerHTML = errorState(err.message);
      revealAfterSkeleton(feed);
      feed.querySelector('[data-retry]')?.addEventListener('click', () => load(selected));
    }
  }

  root.querySelectorAll('[data-season]').forEach((chip) => {
    chip.addEventListener('click', () => {
      selected = chip.dataset.season;
      root.querySelectorAll('[data-season]').forEach((c) => {
        const on = c === chip;
        c.setAttribute('aria-pressed', String(on));
        c.classList.toggle('bg-dark-primary-container', on);
        c.classList.toggle('text-dark-on-primary-container', on);
        c.classList.toggle('border-dark-primary/40', on);
        c.classList.toggle('bg-dark-surface-container', !on);
        c.classList.toggle('text-dark-on-surface', !on);
        c.classList.toggle('border-dark-outline-variant/50', !on);
      });
      load(selected);
    });
  });

  feed.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remind]');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    const id = Number(btn.dataset.remind);
    const media = mediaById.get(id);
    const existing = reminderFor(id);
    if (existing) {
      removeReminder(existing.id);
      toast('Reminder removed');
      btn.setAttribute('aria-pressed', 'false');
      btn.className = 'tap inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors duration-state-change bg-dark-surface-container-high text-dark-on-surface border-dark-outline-variant/50';
      btn.innerHTML = `<span class="material-symbols-outlined text-body-md" aria-hidden="true">notifications_none</span>`;
    } else if (media && makePremiereReminder(media)) {
      toast('Reminder added to Schedule');
      btn.setAttribute('aria-pressed', 'true');
      btn.className = 'tap inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors duration-state-change bg-dark-primary-container text-dark-on-primary-container border-dark-primary/40';
      btn.innerHTML = `<span class="material-symbols-outlined text-body-md" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">notifications_active</span>`;
    } else {
      btn.setAttribute('aria-pressed', 'false');
      btn.className = 'tap inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors duration-state-change bg-dark-surface-container-high text-dark-on-surface border-dark-outline-variant/50';
      btn.innerHTML = `<span class="material-symbols-outlined text-body-md" aria-hidden="true">notifications_none</span>`;
    }
  });

  // Keep "Saved" state correct when returning to this page.
  load('all');
}
