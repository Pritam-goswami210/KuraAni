// PAGE 6 — Schedule. Calendar, glassmorphic time picker, shared reminders.
import { airingBetween, browse, searchAnime } from '../api/anilist.js';
import {
  shell, brandHeader, reminderRow, emptyState, errorState, toast, art,
} from '../ui.js';
import { checkNotificationPermission, requestNotificationPermission } from '../notifications.js';
import {
  state, entriesArray, saveReminder, removeReminder, toggleReminderEnabled, updateReminder,
  remindersOn, activeReminderCount, setReminderMode,
} from '../store.js';
import {
  esc, titleOf, posterOf, studioOf, formatLabel, ymd, parseYmd, addDays, dayHeading, timeLabel,
  DAY_SHORT, to12, from12, debounce,
} from '../lib.js';

const MINUTES = ['00', '15', '30', '45'];

export default {
  render(ctx) {
    const today = new Date();
    const preselectId = ctx.query?.anime ? Number(ctx.query.anime) : null;
    const isPm = today.getHours() >= 12;
    const html = shell({
      active: 'schedule',
      header: brandHeader(),
      body: `
      <section aria-label="Anime release calendar" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 p-gutter-md flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-sm">
            <span class="material-symbols-outlined text-headline-md text-dark-primary" aria-hidden="true">calendar_month</span>
            <h1 class="font-headline text-headline-sm text-dark-on-surface tracking-wide uppercase">Schedule</h1>
          </div>
          <button id="month-toggle-btn" type="button" aria-expanded="false" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-high/75 text-dark-on-surface-variant border border-dark-outline-variant/40 hover:border-dark-primary/60 transition-colors duration-state-change">
            <span class="font-mono text-label-sm" id="month-toggle-label">${today.toLocaleString('en', { month: 'short' })} ${today.getFullYear()}</span>
            <span class="material-symbols-outlined text-body-md transition-transform duration-state-change" id="month-toggle-icon" aria-hidden="true">expand_more</span>
          </button>
        </div>

        <div id="week-strip" class="grid grid-cols-7 gap-gutter-xs items-stretch" role="tablist" aria-label="Select day of week"></div>

        <div id="month-grid" class="hidden pt-gutter-sm border-t border-dark-outline-variant/40 flex-col gap-gutter-sm">
          <div class="flex items-center justify-between">
            <button type="button" id="month-prev" aria-label="Previous month" class="w-8 h-8 rounded-full bg-dark-surface-container-high text-dark-on-surface-variant flex items-center justify-center"><span class="material-symbols-outlined text-body-md">chevron_left</span></button>
            <span id="month-title" class="font-mono text-label-sm text-dark-on-surface"></span>
            <button type="button" id="month-next" aria-label="Next month" class="w-8 h-8 rounded-full bg-dark-surface-container-high text-dark-on-surface-variant flex items-center justify-center"><span class="material-symbols-outlined text-body-md">chevron_right</span></button>
          </div>
          <div class="grid grid-cols-7 text-center">
            ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span class="font-mono text-mono-sm text-dark-on-surface-variant">${d}</span>`).join('')}
          </div>
          <div id="month-days" class="grid grid-cols-7 gap-gutter-xs text-center"></div>
        </div>
      </section>

      <section aria-label="Custom reminder time picker" class="rounded-lg bg-dark-surface-container/80 backdrop-blur-md border border-dark-outline-variant/50 p-gutter-md flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-sm flex-1 min-w-0 overflow-hidden">
            <span class="material-symbols-outlined text-body-lg text-dark-primary shrink-0" aria-hidden="true">alarm_add</span>
            <label class="sr-only" for="reminder-anime-select">Anime for reminder</label>
            <select id="reminder-anime-select" class="w-full min-w-0 bg-transparent border-none p-0 pr-gutter-lg font-headline text-headline-sm text-dark-on-surface focus:ring-0 truncate">
              <option value="" class="bg-dark-surface-container text-dark-on-surface">Choose an anime…</option>
            </select>
          </div>
          <button id="mode-toggle-btn" type="button" data-mode="Weekly" aria-label="Toggle Weekly or Premiere reminder" class="shrink-0 px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant/50 font-mono text-label-sm text-dark-primary">Weekly</button>
        </div>

        <div class="flex flex-col gap-gutter-xs">
          <label class="sr-only" for="anime-search-input">Search any anime</label>
          <input id="anime-search-input" type="search" placeholder="Search any anime…" class="w-full bg-dark-surface-container-high/75 backdrop-blur-md border border-dark-outline-variant/40 rounded-lg px-gutter-md py-gutter-sm text-body-sm text-dark-on-surface focus:ring-0">
          <div id="anime-search-results" class="hidden rounded-lg bg-dark-surface-container/95 backdrop-blur-md border border-dark-outline-variant/40 shadow-lg max-h-[180px] overflow-y-auto"></div>
        </div>

        <div class="rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant/40 px-gutter-md py-gutter-sm grid grid-cols-3 items-center gap-gutter-sm">
          <div class="flex flex-col items-center gap-gutter-xs" aria-label="Select hour">
            <button type="button" id="hour-prev" aria-label="Previous hour" class="font-mono text-mono-sm text-dark-on-surface-variant/80 hover:text-dark-on-surface tabular-nums">—</button>
            <div class="w-full py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant/50 text-center"><span class="font-mono text-headline-md text-dark-on-surface tabular-nums" id="hour-curr">—</span></div>
            <button type="button" id="hour-next" aria-label="Next hour" class="font-mono text-mono-sm text-dark-on-surface-variant/80 hover:text-dark-on-surface tabular-nums">—</button>
          </div>
          <div class="flex flex-col items-center gap-gutter-xs" aria-label="Select minute">
            <button type="button" id="min-prev" aria-label="Previous minute" class="font-mono text-mono-sm text-dark-on-surface-variant/80 hover:text-dark-on-surface tabular-nums">—</button>
            <div class="w-full py-gutter-xs rounded-full bg-dark-primary-container border border-dark-primary/40 text-center"><span class="font-mono text-headline-md text-dark-on-primary-container tabular-nums" id="min-curr">—</span></div>
            <button type="button" id="min-next" aria-label="Next minute" class="font-mono text-mono-sm text-dark-on-surface-variant/80 hover:text-dark-on-surface tabular-nums">—</button>
          </div>
          <div class="flex flex-col items-center justify-center gap-gutter-xs" aria-label="Select AM or PM">
            <span class="font-mono text-label-sm text-dark-on-surface" id="ampm-top">AM</span>
            <button id="ampm-switch" type="button" aria-pressed="${isPm}" aria-label="Toggle AM or PM" class="w-12 h-7 rounded-full border p-1 flex items-center justify-start transition-colors duration-state-change ${isPm ? 'bg-dark-primary-container border-dark-primary/40' : 'bg-dark-surface-container-high border-dark-outline-variant/50'}">
              <span id="ampm-knob" class="w-5 h-5 rounded-full block transition-transform duration-state-change ${isPm ? 'bg-dark-on-primary-container' : 'bg-dark-on-surface-variant'}" style="transform: ${isPm ? 'translateX(20px)' : 'translateX(0px)'}"></span>
            </button>
            <span class="font-mono text-label-sm text-dark-on-surface-variant" id="ampm-bottom">PM</span>
          </div>
        </div>

        <div class="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar" id="offset-chips">
          ${[['airing', 'At Airing'], ['15', '15m Before'], ['60', '1h Before'], ['custom', 'Custom']].map(([k, label]) => `
            <button type="button" data-offset="${k}" aria-pressed="${k === '15'}" class="offset-chip shrink-0 px-gutter-sm py-gutter-xs rounded-full border font-mono text-label-sm transition-colors ${k === '15' ? 'bg-dark-primary-container/40 border-dark-primary/50 text-dark-primary' : 'bg-dark-surface-container-high border-dark-outline-variant/50 text-dark-on-surface-variant hover:border-dark-primary/60'}">${label}</button>`).join('')}
        </div>

        <button type="button" id="save-reminder" class="w-full py-gutter-sm px-gutter-md rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg flex items-center justify-center gap-gutter-xs hover:opacity-95 active:scale-[0.99] transition-transform duration-state-change">
          <span class="material-symbols-outlined text-body-lg" aria-hidden="true">notifications_active</span>
          <span id="save-reminder-label">Set Watch Reminder</span>
        </button>
        <button type="button" id="cancel-edit" class="hidden font-label text-label-md text-dark-on-surface-variant underline">Cancel editing</button>
        <p id="notification-hint" class="font-mono text-label-sm text-dark-on-surface-variant"></p>
      </section>

      <section aria-label="Scheduled anime reminders" class="flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between">
          <h2 id="selected-day-heading" class="font-headline text-headline-sm text-dark-on-surface tracking-wide uppercase tabular-nums">${dayHeading(today)}</h2>
          <span id="reminder-count-badge" class="font-mono text-mono-sm text-dark-primary tabular-nums">0 ACTIVE</span>
        </div>
        <div id="reminders-list" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 overflow-hidden"></div>
      </section>

      <section aria-label="Airing on the selected day" id="airing-section" class="flex flex-col gap-gutter-sm hidden">
        <h2 class="font-headline text-headline-sm text-dark-on-surface tracking-wide uppercase">Airing that day</h2>
        <div id="airing-list" class="rounded-lg bg-dark-surface-container-low/80 backdrop-blur-md border border-dark-outline-variant/40 divide-y divide-dark-outline-variant/30"></div>
      </section>`,
    });
    return { html, mount: (root) => mount(root, ctx) };
  },
};

function mount(root, ctx) {
  // ── Picker state ───────────────────────────────────────────────────────
  const now = new Date();
  const preselectId = ctx.query?.anime ? Number(ctx.query.anime) : null;
  let selectedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let viewMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let mode = state.prefs.reminderMode || 'Weekly';
  let offset = '15';
  let hour12 = to12(now.getHours());
  let pm = now.getHours() >= 12;
  let minIdx = Math.min(3, Math.max(0, Math.round(now.getMinutes() / 15)));
  let editingId = null;
  let animeChoice = null; // { id, title, cover, studio, nextAiringEpisode }
  let searchItems = []; // full media shapes returned by the arbitrary-anime search

  const weekStrip = root.querySelector('#week-strip');
  const monthGrid = root.querySelector('#month-grid');
  const monthDays = root.querySelector('#month-days');
  const monthTitle = root.querySelector('#month-title');
  const monthLabel = root.querySelector('#month-toggle-label');
  const monthIcon = root.querySelector('#month-toggle-icon');
  const list = root.querySelector('#reminders-list');
  const heading = root.querySelector('#selected-day-heading');
  const badge = root.querySelector('#reminder-count-badge');
  const select = root.querySelector('#reminder-anime-select');
  const saveBtn = root.querySelector('#save-reminder');
  const saveLabel = root.querySelector('#save-reminder-label');
  const cancelEdit = root.querySelector('#cancel-edit');
  const modeBtn = root.querySelector('#mode-toggle-btn');
  const hint = root.querySelector('#notification-hint');
  const airingSection = root.querySelector('#airing-section');
  const airingList = root.querySelector('#airing-list');
  const searchInput = root.querySelector('#anime-search-input');
  const searchResults = root.querySelector('#anime-search-results');

  const hasReminderOn = (d) => state.reminders.some((r) => r.enabled && r.date === ymd(d));

  // ── Calendar ───────────────────────────────────────────────────────────
  function weekStart(d) {
    const day = (d.getDay() + 6) % 7; // Monday = 0
    return addDays(d, -day);
  }

  function renderWeek() {
    const start = weekStart(selectedDate);
    const cells = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    weekStrip.innerHTML = cells.map((d) => {
      const on = ymd(d) === ymd(selectedDate);
      const dot = hasReminderOn(d);
      return `
      <button type="button" data-day="${ymd(d)}" aria-selected="${on}" class="day-pill h-full py-gutter-sm rounded-lg flex flex-col items-center justify-between gap-gutter-xs transition-colors duration-state-change ${on ? 'bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40' : 'text-dark-on-surface-variant hover:bg-dark-surface-container-high/60'}">
        <span class="font-mono text-label-sm">${DAY_SHORT[d.getDay()]}</span>
        <span class="font-headline text-headline-sm tabular-nums ${on ? '' : 'text-dark-on-surface'}">${d.getDate()}</span>
        <span class="w-1.5 h-1.5 rounded-full ${dot ? 'bg-warning' : 'bg-dark-outline'}" aria-hidden="true"></span>
      </button>`;
    }).join('');
  }

  function renderMonth() {
    monthTitle.textContent = viewMonth.toLocaleString('en', { month: 'long', year: 'numeric' });
    monthLabel.textContent = viewMonth.toLocaleString('en', { month: 'short', year: 'numeric' });
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span></span>');
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), d);
      const on = ymd(date) === ymd(selectedDate);
      const dot = hasReminderOn(date);
      cells.push(`<button type="button" data-day="${ymd(date)}" aria-selected="${on}" class="relative py-gutter-xs rounded-md font-mono text-mono-sm tabular-nums transition-colors ${on ? 'bg-dark-primary-container text-dark-on-primary-container' : 'text-dark-on-surface hover:bg-dark-surface-container-high'}">
        ${d}${dot ? '<span class="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-warning"></span>' : ''}
      </button>`);
    }
    monthDays.innerHTML = cells.join('');
  }

  function selectDate(d) {
    selectedDate = d;
    viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    renderWeek();
    renderMonth();
    renderList();
    renderAiring();
  }

  // ── Reminder list ──────────────────────────────────────────────────────
  function renderList() {
    const dateStr = ymd(selectedDate);
    const items = remindersOn(dateStr);
    heading.textContent = dayHeading(selectedDate);
    const active = items.filter((r) => r.enabled).length;
    badge.textContent = `${active} ACTIVE`;

    list.innerHTML = items.length
      ? items.map(reminderRow).join('')
      : emptyState({
        icon: 'notifications_off',
        title: 'No reminders',
        body: 'Pick a day, choose an anime and set a reminder — it shows up here.',
      });
  }

  // ── Airing schedule for the day (real data, hidden if unavailable) ─────
  const renderAiring = debounce(async () => {
    const start = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 0, 0, 0);
    const end = addDays(start, 1);
    airingSection.classList.add('hidden');
    try {
      const page = await airingBetween(Math.floor(start.getTime() / 1000), Math.floor(end.getTime() / 1000));
      const rows = (page.airingSchedules || []).slice(0, 6);
      if (!rows.length) return;
      airingList.innerHTML = rows.map((a) => `
        <a href="/anime/${a.media.id}" data-link class="p-gutter-md flex items-center gap-gutter-md">
          ${art({ src: a.media.coverImage?.large, alt: '', title: titleOf(a.media), cls: 'w-10 h-14 rounded-md shrink-0' })}
          <div class="min-w-0 flex-1">
            <p class="font-headline text-headline-sm text-dark-on-surface truncate">${esc(titleOf(a.media))}</p>
            <p class="font-body text-body-sm text-dark-on-surface-variant">Episode ${a.episode}</p>
          </div>
          <span class="font-mono text-mono-sm text-dark-primary tabular-nums shrink-0">${esc(timeLabel(new Date(a.airingAt * 1000).toTimeString().slice(0, 5)))}</span>
        </a>`).join('');
      airingSection.classList.remove('hidden');
    } catch {
      /* airing data is optional */
    }
  }, 150);

  // ── Picker controls ────────────────────────────────────────────────────
  function stored24() {
    return `${String(from12(hour12, pm)).padStart(2, '0')}:${MINUTES[minIdx]}`;
  }

  function renderWheel() {
    const hPrev = hour12 === 1 ? 12 : hour12 - 1;
    const hNext = hour12 === 12 ? 1 : hour12 + 1;
    const mPrev = MINUTES[(minIdx - 1 + MINUTES.length) % MINUTES.length];
    const mNext = MINUTES[(minIdx + 1) % MINUTES.length];
    root.querySelector('#hour-prev').textContent = String(hPrev).padStart(2, '0');
    root.querySelector('#hour-curr').textContent = String(hour12).padStart(2, '0');
    root.querySelector('#hour-next').textContent = String(hNext).padStart(2, '0');
    root.querySelector('#min-prev').textContent = mPrev;
    root.querySelector('#min-curr').textContent = MINUTES[minIdx];
    root.querySelector('#min-next').textContent = mNext;
    root.querySelector('#ampm-top').className = `font-mono text-label-sm ${pm ? 'text-dark-on-surface-variant' : 'text-dark-on-surface'}`;
    root.querySelector('#ampm-bottom').className = `font-mono text-label-sm ${pm ? 'text-dark-on-surface' : 'text-dark-on-surface-variant'}`;
    const sw = root.querySelector('#ampm-switch');
    sw.setAttribute('aria-pressed', String(pm));
    sw.className = `w-12 h-7 rounded-full border p-1 flex items-center justify-start transition-colors duration-state-change ${pm ? 'bg-dark-primary-container border-dark-primary/40' : 'bg-dark-surface-container-high border-dark-outline-variant/50'}`;
    const knob = root.querySelector('#ampm-knob');
    knob.className = `w-5 h-5 rounded-full block transition-transform duration-state-change ${pm ? 'bg-dark-on-primary-container' : 'bg-dark-on-surface-variant'}`;
    knob.style.transform = pm ? 'translateX(20px)' : 'translateX(0px)';
  }

  function renderMode() {
    modeBtn.textContent = mode;
    modeBtn.dataset.mode = mode;
    setReminderMode(mode);
  }

  function renderOffsets() {
    root.querySelectorAll('[data-offset]').forEach((b) => {
      const on = b.dataset.offset === offset;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('bg-dark-primary-container/40', on);
      b.classList.toggle('border-dark-primary/50', on);
      b.classList.toggle('text-dark-primary', on);
      b.classList.toggle('bg-dark-surface-container-high', !on);
      b.classList.toggle('border-dark-outline-variant/50', !on);
      b.classList.toggle('text-dark-on-surface-variant', !on);
    });
  }

  root.querySelector('#hour-prev').addEventListener('click', () => { hour12 = hour12 === 1 ? 12 : hour12 - 1; renderWheel(); });
  root.querySelector('#hour-next').addEventListener('click', () => { hour12 = hour12 === 12 ? 1 : hour12 + 1; renderWheel(); });
  root.querySelector('#min-prev').addEventListener('click', () => { minIdx = (minIdx - 1 + MINUTES.length) % MINUTES.length; renderWheel(); });
  root.querySelector('#min-next').addEventListener('click', () => { minIdx = (minIdx + 1) % MINUTES.length; renderWheel(); });
  root.querySelector('#ampm-switch').addEventListener('click', () => {
    pm = !pm;
    renderWheel();
    const knob = root.querySelector('#ampm-knob');
    knob.classList.remove('knob-aqua-right', 'knob-aqua-left');
    void knob.offsetWidth;
    knob.classList.add(pm ? 'knob-aqua-right' : 'knob-aqua-left');
  });

  modeBtn.addEventListener('click', () => {
    mode = mode === 'Weekly' ? 'Premiere' : 'Weekly';
    renderMode();
  });

  root.querySelectorAll('[data-offset]').forEach((chip) => {
    chip.addEventListener('click', () => {
      offset = chip.dataset.offset;
      renderOffsets();
      applyOffset();
    });
  });

  /** When the anime has a real airing time, offsets shift the picker to it. */
  function applyOffset() {
    const air = animeChoice?.nextAiringEpisode;
    if (!air?.airingAt || offset === 'custom') return;
    const when = new Date((air.airingAt - (offset === 'airing' ? 0 : Number(offset) * 60)) * 1000);
    selectedDate = new Date(when.getFullYear(), when.getMonth(), when.getDate());
    hour12 = to12(when.getHours());
    pm = when.getHours() >= 12;
    const step = Math.round(when.getMinutes() / 15) % 4;
    minIdx = step;
    viewMonth = new Date(when.getFullYear(), when.getMonth(), 1);
    renderWheel();
    renderWeek();
    renderMonth();
    renderList();
    renderAiring();
    toast(`Airing ${timeLabel(when.toTimeString().slice(0, 5))} ${offset === 'airing' ? '' : `${offset}m before`}`.trim());
  }

  // ── Anime select ───────────────────────────────────────────────────────
  const START_DATE = (m) => {
    const s = m.startDate || m.media?.startDate;
    return s ? `${s.year}-${String(s.month || 1).padStart(2, '0')}-${String(s.day || 1).padStart(2, '0')}` : null;
  };

  let optionsLoaded = false;
  async function fillSelect() {
    if (optionsLoaded) return;
    optionsLoaded = true;

    const fromList = entriesArray().map((e) => ({
      id: e.mediaId,
      title: titleOf(e.media),
      cover: posterOf(e.media),
      studio: studioOf(e.media),
      nextAiringEpisode: e.media?.nextAiringEpisode || null,
      startDate: e.media?.startDate || null,
      episodes: e.media?.episodes || null,
    }));

    let items = fromList;
    let headingLabel = 'Your list';
    if (!items.length) {
      try {
        const page = await browse({ sort: ['TRENDING_DESC'], perPage: 10 });
        headingLabel = 'Trending now';
        items = page.media.map((m) => ({
          id: m.id, title: titleOf(m), cover: posterOf(m), studio: studioOf(m),
          nextAiringEpisode: m.nextAiringEpisode, startDate: m.startDate, episodes: m.episodes,
        }));
      } catch {
        items = [];
      }
    }

    select.innerHTML = `<option value="" class="bg-dark-surface-container text-dark-on-surface">Choose an anime…</option>
      <optgroup label="${esc(headingLabel)}" class="bg-dark-surface-container">
        ${items.map((m) => `<option class="bg-dark-surface-container text-dark-on-surface" value="${m.id}">${esc(m.title)}</option>`).join('')}
      </optgroup>`;
    select._items = items;
  }

  /** Apply an anime to the picker (date, time, mode) without saving a reminder. */
  function applyAnimeChoice(anime) {
    animeChoice = anime;
    const air = anime.nextAiringEpisode;
    if (air?.airingAt) {
      mode = 'Premiere';
      renderMode();
      const when = new Date(air.airingAt * 1000);
      selectedDate = new Date(when.getFullYear(), when.getMonth(), when.getDate());
      hour12 = to12(when.getHours());
      pm = when.getHours() >= 12;
      minIdx = Math.round(when.getMinutes() / 15) % 4;
      viewMonth = new Date(when.getFullYear(), when.getMonth(), 1);
      toast(`Next episode airs ${timeLabel(when.toTimeString().slice(0, 5))}`);
    } else if (START_DATE(anime)) {
      const d = parseYmd(START_DATE(anime));
      selectedDate = d;
      viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      toast('No airing time yet — using the release date');
    }
    renderWheel();
    renderWeek();
    renderMonth();
    renderList();
    renderAiring();
  }

  select.addEventListener('change', async () => {
    await fillSelect();
    const id = Number(select.value);
    const anime = (select._items || []).find((m) => m.id === id) || null;
    if (!anime) return;
    applyAnimeChoice(anime);
  });

  // ── Search any anime (schedule titles not already in your list) ─────────
  let searchSeq = 0;
  function showSearchResults(items, term) {
    searchItems = items;
    searchResults.dataset.filled = '1';
    searchResults.classList.remove('hidden');
    searchResults.innerHTML = items.length
      ? items.map((m) => `
        <button type="button" data-search-id="${m.id}" class="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm text-left border-b border-dark-outline-variant/30 last:border-0 bg-dark-surface-container hover:bg-dark-surface-container-high/60 text-dark-on-surface transition-colors">
          ${art({ src: posterOf(m), alt: '', title: titleOf(m), cls: 'w-8 h-12 rounded-sm shrink-0' })}
          <div class="min-w-0 flex-1">
            <p class="font-headline text-headline-sm text-dark-on-surface truncate">${esc(titleOf(m))}</p>
            <p class="font-body text-body-sm text-dark-on-surface-variant truncate">${esc([m.seasonYear, formatLabel(m.format), studioOf(m)].filter(Boolean).join(' · ') || '—')}</p>
          </div>
        </button>`).join('')
      : emptyState({ icon: 'search_off', title: 'No results', body: `Nothing found for "${term}".` });
  }

  searchInput.addEventListener('input', debounce(async () => {
    const term = searchInput.value.trim();
    if (!term || term.length < 2) {
      searchResults.classList.add('hidden');
      return;
    }
    const seq = ++searchSeq;
    try {
      const items = await searchAnime(term);
      if (seq === searchSeq) showSearchResults(items, term);
    } catch {
      if (seq === searchSeq) searchResults.innerHTML = errorState('Search failed.');
    }
  }, 300));

  searchResults.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-search-id]');
    if (!btn) return;
    searchResults.classList.add('hidden');
    searchInput.value = '';
    const id = Number(btn.dataset.searchId);
    const raw = searchItems.find((m) => m.id === id);
    if (!raw) return;
    // Normalize an arbitrary search result into the same shape as a list item
    // so it can be selected, saved, and reopened from the quick-pick select.
    const item = {
      id: raw.id,
      title: titleOf(raw),
      cover: posterOf(raw),
      studio: studioOf(raw),
      nextAiringEpisode: raw.nextAiringEpisode,
      startDate: raw.startDate,
      episodes: raw.episodes,
    };
    const already = select._items ? select._items.some((m) => m.id === id) : false;
    if (!already) {
      const opt = document.createElement('option');
      opt.value = String(id);
      opt.textContent = item.title;
      select.appendChild(opt);
      select._items = [...(select._items || []), item];
    }
    select.value = String(id);
    applyAnimeChoice(item);
  });

  root.addEventListener('click', (e) => {
    if (!searchResults.contains(e.target) && e.target !== searchInput) searchResults.classList.add('hidden');
  });

  // ── Save / edit / delete ───────────────────────────────────────────────
  saveBtn.addEventListener('click', async () => {
    await fillSelect();
    const id = Number(select.value);
    const anime = (select._items || []).find((m) => m.id === id);
    if (!anime) {
      toast('Choose an anime first');
      select.focus();
      return;
    }
    const payload = {
      mediaId: anime.id,
      title: anime.title,
      cover: anime.cover,
      studio: anime.studio,
      date: ymd(selectedDate),
      time: stored24(),
      timeKnown: true,
      mode,
      offset,
      episode: anime.nextAiringEpisode?.episode || null,
    };

    if (editingId) {
      updateReminder(editingId, payload);
      toast('Reminder updated');
      stopEditing();
    } else {
      const { updated } = saveReminder(payload);
      toast(updated ? 'Existing reminder updated' : 'Watch reminder saved');
    }
    renderList();
    renderWeek();
    renderMonth();
    renderAiring();
  });

  function startEditing(r) {
    editingId = r.id;
    select.value = String(r.mediaId);
    animeChoice = { id: r.mediaId, title: r.title, cover: r.cover };
    mode = r.mode;
    offset = r.offset || 'custom';
    const d = parseYmd(r.date);
    selectedDate = d;
    viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    const [h, m] = (r.time || '00:00').split(':').map(Number);
    hour12 = to12(h);
    pm = h >= 12;
    minIdx = Math.max(0, MINUTES.indexOf(String(m).padStart(2, '0')));
    saveLabel.textContent = 'Update Reminder';
    cancelEdit.classList.remove('hidden');
    renderWheel();
    renderMode();
    renderOffsets();
    renderWeek();
    renderMonth();
    renderList();
    root.querySelector('#reminder-anime-select').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function stopEditing() {
    editingId = null;
    saveLabel.textContent = 'Set Watch Reminder';
    cancelEdit.classList.add('hidden');
  }

  cancelEdit.addEventListener('click', () => {
    stopEditing();
    toast('Edit cancelled');
  });

  list.addEventListener('click', (e) => {
    const del = e.target.closest('[data-reminder-delete]');
    if (del) {
      const r = state.reminders.find((x) => x.id === del.dataset.reminderDelete);
      if (!r) return;
      removeReminder(r.id);
      if (editingId === r.id) stopEditing();
      toast('Reminder deleted');
      renderList(); renderWeek(); renderMonth();
      return;
    }

    const toggle = e.target.closest('[data-reminder-toggle]');
    if (toggle) {
      toggleReminderEnabled(toggle.dataset.reminderToggle);
      renderList(); renderWeek(); renderMonth();
      return;
    }

    const edit = e.target.closest('[data-reminder-edit]');
    if (edit) {
      const r = state.reminders.find((x) => x.id === edit.dataset.reminderEdit);
      if (r) startEditing(r);
    }
  });

  // ── Month expand / navigation ──────────────────────────────────────────
  root.querySelector('#month-toggle-btn').addEventListener('click', () => {
    const open = root.querySelector('#month-toggle-btn').getAttribute('aria-expanded') === 'true';
    root.querySelector('#month-toggle-btn').setAttribute('aria-expanded', String(!open));
    monthGrid.classList.toggle('hidden', open);
    monthGrid.classList.toggle('flex', !open);
    monthIcon.style.transform = open ? 'rotate(0deg)' : 'rotate(180deg)';
    if (!open) renderMonth();
  });

  root.querySelector('#month-prev').addEventListener('click', () => {
    viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1);
    renderMonth();
  });
  root.querySelector('#month-next').addEventListener('click', () => {
    viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1);
    renderMonth();
  });

  weekStrip.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-day]');
    if (btn) selectDate(parseYmd(btn.dataset.day));
  });
  monthDays.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-day]');
    if (btn) selectDate(parseYmd(btn.dataset.day));
  });

  // ── Notifications ──────────────────────────────────────────────────────
  async function renderHint() {
    const granted = await checkNotificationPermission();
    if (!granted) {
      hint.innerHTML = '<button type="button" class="underline text-dark-primary" id="enable-notif">Enable notifications</button> (delivered even when the app is closed)';
      root.querySelector('#enable-notif')?.addEventListener('click', async () => {
        const ok = await requestNotificationPermission();
        toast(ok ? 'Notifications enabled' : 'Notifications blocked');
        renderHint();
      });
      return;
    }
    hint.textContent = 'Notifications on — delivered even when the app is closed.';
  }

  // ── Boot ───────────────────────────────────────────────────────────────
  renderMode();
  renderOffsets();
  renderWheel();
  renderWeek();
  renderMonth();
  renderList();
  renderHint();
  renderAiring();
  fillSelect().then(() => {
    // Route into scheduling from a detail page (e.g. Plan to Watch → schedule).
    if (preselectId) {
      const anime = (select._items || []).find((m) => m.id === preselectId);
      if (anime) {
        select.value = String(preselectId);
        applyAnimeChoice(anime);
      }
    }
  });

  const active = activeReminderCount();
  if (active > 0) badge.title = `${active} active reminder${active === 1 ? '' : 's'} in total`;
}
