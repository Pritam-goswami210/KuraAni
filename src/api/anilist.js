// AniList GraphQL client. One place for every request: caching, dedupe, retry, auth header.
const ENDPOINT = 'https://graphql.anilist.co';

import { Capacitor } from '@capacitor/core';

// Each AniList client allows only one redirect URI. Use different clients for
// web (localhost) vs Android (custom URI scheme):
//   - Client 59374 → http://localhost:5173/auth/callback (web dev)
//   - Client 59130 → kuraani://auth/callback (Android APK)
const WEB_CLIENT_ID = import.meta.env.VITE_ANILIST_CLIENT_ID || '';
const NATIVE_CLIENT_ID = '59130';

export const CLIENT_ID = Capacitor.isNativePlatform() ? NATIVE_CLIENT_ID : WEB_CLIENT_ID;
const configuredRedirect = import.meta.env.VITE_ANILIST_REDIRECT_URI || '';
// Use the configured redirect only when it matches this origin; otherwise fall back
// to the current origin so the same build works on web, localhost dev, and Capacitor.
// On native (Android/iOS WebView) use a custom URI scheme so AniList can redirect back
// into the app; localhost is meaningless on a device.
export const REDIRECT_URI = (() => {
  if (Capacitor.isNativePlatform()) {
    return 'kuraani://auth/callback';
  }
  if (configuredRedirect) {
    try {
      const cfg = new URL(configuredRedirect);
      // Keep explicit non-localhost redirects; keep localhost redirects only on the same dev origin.
      if (cfg.hostname !== 'localhost' || location.origin === cfg.origin) return configuredRedirect;
    } catch { /* fall back */ }
  }
  return `${location.origin}/auth/callback`;
})();

let authToken = null;
export function setAuthToken(token) {
  authToken = token || null;
}

export class AniListError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'AniListError';
    this.status = status;
  }
}

// ── Response cache: in-memory + IndexedDB persistence, with stale-while-revalidate ──
const CACHE_TTL = 5 * 60 * 1000; // hot in-memory TTL
const STALE_MAX = 24 * 60 * 1000; // serve stale data before this, then block on refresh
const MAX_CACHED = 120; // bound IDB growth for long-lived installs
const cache = new Map(); // key -> { at, data, ttl, swr }
const inflight = new Map();

const keyOf = (query, variables) => query.replace(/\s+/g, ' ').trim() + JSON.stringify(variables || {});

const DELAY = (ms) => new Promise((r) => setTimeout(r, ms));

function policyFor(query, variables) {
  if (/query Airing\(/.test(query)) return { ttl: 2 * 60 * 1000, swr: false };
  if (/query Detail\(/.test(query)) return { ttl: 60 * 60 * 1000, swr: true };
  const v = variables || {};
  if (v.status === 'NOT_YET_RELEASED') return { ttl: 6 * 60 * 1000, swr: true };
  if (v.season) return { ttl: 30 * 60 * 1000, swr: true };
  if (v.search) return { ttl: 10 * 60 * 1000, swr: true };
  return { ttl: CACHE_TTL, swr: true };
}

let rateInfo = { remaining: 90, resetAt: Math.floor(Date.now() / 1000) + 60 };

async function request(query, variables, attempt = 0) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables: variables || {} }),
    });
  } catch {
    throw new AniListError('Network unavailable. Check your connection and retry.', 0);
  }

  rateInfo = {
    remaining: Number(res.headers.get('X-RateLimit-Remaining') ?? rateInfo.remaining),
    resetAt: Number(res.headers.get('X-RateLimit-Reset')) || rateInfo.resetAt,
  };

  // AniList allows 90 req/min. Back off once instead of hammering; give up fast if the wait is long.
  if (res.status === 429) {
    const retrySec = Number(res.headers.get('Retry-After')) || Math.max(1, Math.ceil(rateInfo.resetAt - Date.now() / 1000));
    const waitMs = retrySec * 1000;
    if (attempt >= 1 || waitMs > 20_000) {
      throw new AniListError(`AniList rate limit reached. Try again in ${Math.ceil(waitMs / 1000)}s.`, 429);
    }
    await DELAY(waitMs);
    return request(query, variables, attempt + 1);
  }

  let json = null;
  try {
    json = await res.json();
  } catch {
    throw new AniListError(`AniList returned an unreadable response (${res.status}).`, res.status);
  }

  if (!res.ok || (json.errors && json.errors.length)) {
    const msg = json?.errors?.[0]?.message || `AniList request failed (${res.status}).`;
    throw new AniListError(msg, res.status);
  }
  return json.data;
}

export function getRateLimitInfo() {
  return { ...rateInfo };
}

// ── Persistent cache (IndexedDB) ─────────────────────────────────────────────
const DB_NAME = 'kuraani-cache';
const DB_VERSION = 1;
const STORE = 'entries';

// Cache the open connection promise so we don't reopen IDB per operation.
let dbPromise = null;
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }
  return dbPromise;
}

async function idbGetAll() {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const rq = tx.objectStore(STORE).getAll();
    rq.onsuccess = () => resolve(rq.result || []);
    rq.onerror = () => reject(rq.error);
  });
}

function idbClear() {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve();
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      }),
  );
}

function idbPut(key, entry) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        if (!db) return resolve();
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(entry, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

/** Load persisted cache entries into the memory cache before the first render. */
async function hydrate() {
  try {
    const rows = await idbGetAll();
    const now = Date.now();
    for (const r of rows) {
      if (!r || !r.key || !r.data) continue;
      if (now - (r.at || 0) < (r.ttl || CACHE_TTL) && now - (r.at || 0) < STALE_MAX) {
        cache.set(r.key, { at: r.at, data: r.data, ttl: r.ttl, swr: r.swr });
      }
    }
  } catch {
    /* IDB unavailable: fall back to memory-only cache */
  }
}

/** Hydrate the persisted public-data cache before the first render. */
export async function hydrateCache() {
  await hydrate();
}

/** Write-through to IndexedDB (public data only; never for auth/user queries). */
function persistEntry(key, entry) {
  idbPut(key, entry).catch(() => {});
  if (cache.size > MAX_CACHED) cache.clear();
}

/** Public, cached GraphQL request: fresh hit serves instantly, stale serves + refreshes in background. */
export async function gql(query, variables) {
  const key = keyOf(query, variables);
  const policy = policyFor(query, variables);

  const hit = cache.get(key);
  if (hit) {
    const age = Date.now() - hit.at;
    if (age < hit.ttl) return hit.data;
    if (age < STALE_MAX) {
      // Stale-while-revalidate: paint cached data now, refresh silently afterwards.
      refreshAfterStale(key, query, variables, policy);
      return hit.data;
    }
  }

  const existing = inflight.get(key);
  if (existing) return existing;

  const p = request(query, variables)
    .then((data) => {
      const entry = { at: Date.now(), data, ttl: policy.ttl, swr: policy.swr };
      cache.set(key, entry);
      persistEntry(key, entry);
      return data;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

function refreshAfterStale(key, query, variables, policy) {
  request(query, variables)
    .then((data) => {
      const entry = { at: Date.now(), data, ttl: policy.ttl, swr: policy.swr };
      cache.set(key, entry);
      persistEntry(key, entry);
    })
    .catch(() => {
      /* keep serving the stale copy; retry on next visit */
    });
}

/** Authenticated request (never cached). */
export async function gqlAuth(query, variables) {
  if (!authToken) throw new AniListError('Not connected to AniList.', 401);
  return request(query, variables);
}

export function clearApiCache() {
  cache.clear();
  idbClear().catch(() => {});
}

// ── GraphQL documents ──────────────────────────────────────────────────────
const MEDIA_FIELDS = `
fragment mediaFields on Media {
  id
  title { romaji english native }
  coverImage { large extraLarge color }
  bannerImage
  format status
  episodes duration
  averageScore meanScore popularity favourites
  description(asHtml: false)
  genres
  season seasonYear
  startDate { year month day }
  endDate { year month day }
  studios(isMain: true) { edges { node { id name } } }
  nextAiringEpisode { airingAt episode timeUntilAiring }
  isAdult
  source
  externalLinks { site url type }
}`;

const BROWSE_MEDIA_FIELDS = `
fragment browseMediaFields on Media {
  id
  title { romaji english native }
  coverImage { large extraLarge color }
  bannerImage
  format status
  episodes
  averageScore popularity
  genres
  season seasonYear
  startDate { year month day }
  studios(isMain: true) { edges { node { id name } } }
  nextAiringEpisode { airingAt episode timeUntilAiring }
}`;

const BROWSE = `
query Browse($page: Int, $perPage: Int, $sort: [MediaSort], $format: MediaFormat, $status: MediaStatus, $season: MediaSeason, $seasonYear: Int, $genre: String, $search: String) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { currentPage lastPage hasNextPage }
    media(type: ANIME, isAdult: false, sort: $sort, format: $format, status: $status, season: $season, seasonYear: $seasonYear, genre: $genre, search: $search) {
      ...browseMediaFields
    }
  }
}
${BROWSE_MEDIA_FIELDS}`;

export async function browse(opts = {}) {
  // AniList returns HTTP 500 when format_in is sent as null, so multi-format
  // filters are run as separate single-format queries and merged here.
  if (opts.formats?.length) {
    const pages = await Promise.all(
      opts.formats.map((format) => browse({ ...opts, formats: null, format, perPage: opts.perPage || 12 })),
    );
    const seen = new Set();
    const media = pages.flatMap((p) => p.media || [])
      .filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)))
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return { media, pageInfo: { currentPage: 1, lastPage: 1, hasNextPage: false } };
  }

  const data = await gql(BROWSE, prune({
    page: opts.page || 1,
    perPage: opts.perPage || 12,
    sort: opts.sort || ['POPULARITY_DESC'],
    format: opts.format || null,
    status: opts.status || null,
    season: opts.season || null,
    seasonYear: opts.seasonYear || null,
    genre: opts.genre || null,
    search: opts.search || null,
  }));
  return data.Page;
}

/** AniList treats explicit null filters as real filters (returning nothing), so drop them. */
function prune(vars) {
  return Object.fromEntries(Object.entries(vars).filter(([, v]) => v !== null && v !== undefined));
}

export const searchAnime = (term, page = 1) =>
  browse({ search: term, sort: ['SEARCH_MATCH'], perPage: 20, page }).then((p) => p.media);

const DETAIL = `
query Detail($id: Int) {
  Media(id: $id, type: ANIME) { ...mediaFields trailer { id site } rankings { rank type context } }
}
${MEDIA_FIELDS}`;

export async function animeById(id) {
  const data = await gql(DETAIL, { id });
  return data.Media;
}

/** Public detail prefetch for hover intent (dedupes with in-flight detail loads). */
export async function prefetchAnime(id) {
  try {
    await animeById(id);
  } catch {
    /* cold miss or offline: ignore */
  }
}

const VIEWER = `
query Viewer {
  Viewer {
    id name siteUrl
    avatar { large medium }
    bannerImage
    about(asHtml: false)
    createdAt
    options { profileColor }
    statistics { anime {
      count meanScore minutesWatched episodesWatched
      statuses { status count }
    } }
  }
}`;

export async function viewer() {
  const data = await gqlAuth(VIEWER);
  return data.Viewer;
}

const USER_LIST = `
query UserList($userId: Int) {
  MediaListCollection(userId: $userId, type: ANIME) {
    lists { name entries { id mediaId status progress score updatedAt media { ...mediaFields } } }
  }
}
${MEDIA_FIELDS}`;

export async function userList(userId) {
  const data = await gqlAuth(USER_LIST, { userId });
  return data.MediaListCollection.lists;
}

const SAVE_ENTRY = `
mutation Save($mediaId: Int, $status: MediaListStatus, $progress: Int) {
  SaveMediaListEntry(mediaId: $mediaId, status: $status, progress: $progress) { id mediaId status progress }
}`;

export async function saveEntry({ mediaId, status, progress }) {
  const data = await gqlAuth(SAVE_ENTRY, { mediaId, status, progress });
  return data.SaveMediaListEntry;
}

const DELETE_ENTRY = `mutation Delete($id: Int) { DeleteMediaListEntry(id: $id) { deleted } }`;

export async function deleteEntry(id) {
  const data = await gqlAuth(DELETE_ENTRY, { id });
  return data.DeleteMediaListEntry?.deleted;
}

const AIRING = `
query Airing($from: Int, $to: Int, $page: Int) {
  Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
      airingAt episode
      media { id title { romaji english } coverImage { large } }
    }
  }
}`;

/** Airing episodes in a unix-second window. */
export async function airingBetween(fromSec, toSec, page = 1) {
  const data = await gql(AIRING, { from: fromSec, to: toSec, page });
  return data.Page;
}
