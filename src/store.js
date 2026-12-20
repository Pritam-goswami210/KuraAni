// Shared state + persistence. Every page reads and writes here; nothing keeps its own copy.
import { setAuthToken, viewer as fetchViewer, userList, saveEntry, deleteEntry } from './api/anilist.js';
import { appStatus, TO_ANILIST, uid, ymd } from './lib.js';
import { scheduleReminderNotification, cancelReminderNotification } from './notifications.js';

const KEY = 'kuraani:v1';

const defaults = () => ({
  entries: {}, // mediaId -> { mediaId, listId, status, progress, updatedAt, media, pendingSync }
  reminders: [], // { id, mediaId, title, cover, studio, date, time, mode, offset, episode, enabled, createdAt }
  prefs: { status: 'all', mediaType: 'anime', sort: 'updated', reminderMode: 'Weekly' },
  auth: { token: null, expiresAt: 0, user: null },
});

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return defaults();
    const base = defaults();
    return {
      entries: raw.entries || base.entries,
      reminders: Array.isArray(raw.reminders) ? raw.reminders : base.reminders,
      prefs: { ...base.prefs, ...(raw.prefs || {}) },
      auth: { ...base.auth, ...(raw.auth || {}) },
    };
  } catch {
    return defaults();
  }
}

export const state = load();
export const isAuthed = () => Boolean(state.auth.token) && state.auth.expiresAt > Date.now();

let listener = null;
export function subscribe(fn) {
  listener = fn;
  return () => { if (listener === fn) listener = null; };
}
function emit() {
  persist();
  listener?.();
}

function persist() {
  // Write immediately: a deferred write can be lost when the app is closed or
  // the page reloads right after a change.
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* quota full: keep the session usable, data stays in memory */
  }
}

// ── Media shape kept in storage ────────────────────────────────────────────
export function slim(m) {
  if (!m) return null;
  return {
    id: m.id,
    title: m.title,
    coverImage: m.coverImage,
    bannerImage: m.bannerImage,
    format: m.format,
    status: m.status,
    episodes: m.episodes,
    duration: m.duration,
    averageScore: m.averageScore,
    genres: m.genres,
    description: m.description,
    season: m.season,
    seasonYear: m.seasonYear,
    startDate: m.startDate,
    studios: m.studios,
    nextAiringEpisode: m.nextAiringEpisode,
    source: m.source,
    externalLinks: m.externalLinks,
    popularity: m.popularity,
  };
}

// ── Auth ───────────────────────────────────────────────────────────────────
export async function adoptToken(token, expiresInSeconds = 31536000) {
  const expiresAt = Date.now() + Number(expiresInSeconds || 31536000) * 1000;
  state.auth = { token, expiresAt, user: null };
  setAuthToken(token);
  emit();
  try {
    await loadAniListUser();
  } catch (err) {
    // Never keep a token AniList has already rejected.
    logout();
    throw err;
  }
  return state.auth.user;
}

export async function loadAniListUser() {
  if (!isAuthed()) return null;
  setAuthToken(state.auth.token);
  const me = await fetchViewer();
  state.auth.user = {
    id: me.id,
    name: me.name,
    avatar: me.avatar?.large || me.avatar?.medium || '',
    bannerImage: me.bannerImage,
    about: me.about,
    createdAt: me.createdAt,
    siteUrl: me.siteUrl || `https://anilist.co/user/${me.name}`,
    options: me.options,
  };
  emit();
  await mergeRemoteList(me.id);
  return state.auth.user;
}

export function logout() {
  state.auth = { token: null, expiresAt: 0, user: null };
  setAuthToken(null);
  emit();
}

async function mergeRemoteList(userId) {
  const lists = await userList(userId);
  const remote = lists.flatMap((l) => l.entries);
  const push = [];

  for (const r of remote) {
    if (!r.media) continue;
    const local = state.entries[r.mediaId];
    if (local && local.progress > (r.progress || 0)) {
      push.push(local); // local is further along: keep it, sync up
      local.listId = r.id;
      local.media = slim(r.media);
      continue;
    }
    state.entries[r.mediaId] = {
      mediaId: r.mediaId,
      listId: r.id,
      status: appStatus(r.status),
      progress: r.progress || 0,
      updatedAt: r.updatedAt || Math.floor(Date.now() / 1000),
      media: slim(r.media),
    };
  }

  // Guest entries that never made it to AniList.
  for (const e of Object.values(state.entries)) {
    if (!e.listId) push.push(e);
  }

  emit();
  for (const e of push) syncEntry(e);
}

// ── Watchlist ──────────────────────────────────────────────────────────────
export const entriesArray = () => Object.values(state.entries);
export const entryOf = (mediaId) => state.entries[Number(mediaId)] || null;

export function upsertEntry(media, patch = {}) {
  const id = Number(media?.id ?? patch.mediaId);
  if (!id) return null;
  const now = Math.floor(Date.now() / 1000);
  const existing = state.entries[id];
  const entry = existing || {
    mediaId: id, listId: null, status: 'plan', progress: 0, updatedAt: now, media: slim(media),
  };
  if (media) entry.media = slim(media);
  Object.assign(entry, patch, { updatedAt: now });
  state.entries[id] = entry;

  if (entry.progress >= (entry.media?.episodes || Infinity) && entry.status !== 'completed') {
    entry.status = 'completed';
  }

  emit();
  syncEntry(entry);
  return entry;
}

export function setStatus(mediaId, status, media) {
  const entry = entryOf(mediaId);
  const total = media?.episodes || entry?.media?.episodes || 0;
  const patch = { mediaId: Number(mediaId), status };
  // Marking an anime Completed watches all *known* episodes. Ongoing or
  // metadata-missing titles (total unknown) are never given an invented count.
  if (status === 'completed' && total && total > 0) patch.progress = total;
  return upsertEntry(media, patch);
}

export function bumpProgress(mediaId, media) {
  const entry = entryOf(mediaId);
  if (entry && !media) media = entry.media;
  const total = entry?.media?.episodes || Number(media?.episodes) || 0;
  const current = entry?.progress || 0;
  if (total && current >= total) return { entry, capped: true };
  const next = current + 1;
  const patch = { progress: next };
  const status = entry?.status || 'watching';
  if (status === 'plan' || status === 'hold') patch.status = 'watching';
  if (total && next >= total) patch.status = 'completed';
  return { entry: upsertEntry(media || entry.media, patch), capped: false };
}

export function setProgress(mediaId, progress) {
  const entry = entryOf(mediaId);
  if (!entry) return null;
  return upsertEntry(entry.media, { progress: Math.max(0, Number(progress) || 0) });
}

export function removeEntry(mediaId) {
  const entry = entryOf(mediaId);
  if (!entry) return;
  delete state.entries[Number(mediaId)];
  emit();
  if (entry.listId && isAuthed()) deleteEntry(entry.listId).catch(() => {});
}

export async function syncEntry(entry) {
  if (!isAuthed() || !entry) return;
  try {
    const saved = await saveEntry({
      mediaId: entry.mediaId,
      status: TO_ANILIST[entry.status] || 'PLANNING',
      progress: entry.progress || 0,
    });
    entry.listId = saved?.id || entry.listId;
    entry.pendingSync = false;
    emit();
  } catch {
    entry.pendingSync = true; // keep the local change; retry on next login/sync
    emit();
  }
}

// ── Reminders ──────────────────────────────────────────────────────────────
/** One reminder per anime per mode: saving the same pair updates instead of duplicating. */
async function syncReminderNotification(r) {
  try {
    if (r?.enabled) await scheduleReminderNotification(r);
    else await cancelReminderNotification(r);
  } catch { /* native scheduling unavailable; in-app fallback still runs */ }
}

export function saveReminder(data) {
  const existing = state.reminders.find(
    (r) => r.mediaId === Number(data.mediaId) && r.mode === data.mode,
  );
  if (existing) {
    Object.assign(existing, data, { id: existing.id, createdAt: existing.createdAt });
    emit();
    void syncReminderNotification(existing);
    return { reminder: existing, updated: true };
  }
  const reminder = {
    id: uid(),
    mediaId: Number(data.mediaId),
    title: data.title || 'Unknown title',
    cover: data.cover || '',
    studio: data.studio || '',
    date: data.date,
    time: data.time || '00:00',
    timeKnown: data.timeKnown !== false,
    mode: data.mode || 'Weekly',
    offset: data.offset || 'airing',
    episode: data.episode || null,
    enabled: true,
    createdAt: Date.now(),
  };
  state.reminders.push(reminder);
  emit();
  void syncReminderNotification(reminder);
  return { reminder, updated: false };
}

export function removeReminder(id) {
  const r = state.reminders.find((x) => x.id === id);
  if (r) void cancelReminderNotification(r);
  state.reminders = state.reminders.filter((r) => r.id !== id);
  emit();
}

export function toggleReminderEnabled(id) {
  const r = state.reminders.find((x) => x.id === id);
  if (!r) return;
  r.enabled = !r.enabled;
  emit();
  void syncReminderNotification(r);
}

export const reminderFor = (mediaId) =>
  state.reminders.find((r) => r.mediaId === Number(mediaId)) || null;

export const remindersOn = (dateStr) => state.reminders.filter((r) => r.date === dateStr);
export const activeReminderCount = () => state.reminders.filter((r) => r.enabled).length;

export function updateReminder(id, patch) {
  const r = state.reminders.find((x) => x.id === id);
  if (!r) return;
  Object.assign(r, patch);
  emit();
  void syncReminderNotification(r);
}

// ── Preferences ────────────────────────────────────────────────────────────
export function setPref(key, value) {
  state.prefs[key] = value;
  emit();
}

export function setReminderMode(mode) {
  state.prefs.reminderMode = mode;
  emit();
}

export const todayStr = () => ymd(new Date());
