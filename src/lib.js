// Small shared helpers: AniList field formatting, seasons, dates, escaping.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const titleOf = (m) => m?.title?.english || m?.title?.romaji || m?.title?.native || 'Unknown title';
export const studioOf = (m) => m?.studios?.edges?.[0]?.node?.name || '';
export const coverOf = (m) => m?.coverImage?.extraLarge || m?.coverImage?.large || '';
export const posterOf = (m) => m?.coverImage?.large || m?.coverImage?.extraLarge || '';
export const bannerOf = (m) => m?.bannerImage || m?.coverImage?.extraLarge || m?.coverImage?.large || '';

export function stripHtml(s) {
  if (!s) return '';
  return String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
}

const FORMATS = {
  TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special',
  OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music',
};
export const formatLabel = (f) => FORMATS[f] || '';

const APP_STATUS = {
  CURRENT: 'watching', WATCHING: 'watching',
  PLANNING: 'plan', COMPLETED: 'completed', PAUSED: 'hold', DROPPED: 'dropped', REPEATING: 'watching',
};
export const appStatus = (s) => APP_STATUS[s] || 'plan';

export const STATUS_LABEL = {
  watching: 'Watching', plan: 'Plan to Watch', completed: 'Completed', hold: 'On Hold', dropped: 'Dropped',
};
export const TO_ANILIST = {
  watching: 'WATCHING', plan: 'PLANNING', completed: 'COMPLETED', hold: 'PAUSED', dropped: 'DROPPED',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026" | "Mar 2026" | "Mar 8, 2026" — null when AniList has no date. */
export function releaseLabel(d) {
  if (!d || !d.year) return '';
  if (!d.month) return String(d.year);
  if (!d.day) return `${MONTHS[d.month - 1]} ${d.year}`;
  return `${MONTHS[d.month - 1]} ${d.day}, ${d.year}`;
}

export function countdown(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  if (d > 0) return `${d}d ${h}h`;
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// AniList season rules: WINTER = Dec/Jan/Feb, SPRING = Mar-May, SUMMER = Jun-Aug, FALL = Sep-Nov.
export const SEASON_OF_MONTH = (m) =>
  m === 12 || m <= 2 ? 'WINTER' : m <= 5 ? 'SPRING' : m <= 8 ? 'SUMMER' : 'FALL';

export function currentSeason(date = new Date()) {
  const m = date.getMonth() + 1;
  const season = SEASON_OF_MONTH(m);
  return { season, year: m === 12 ? date.getFullYear() + 1 : date.getFullYear() };
}

export function nextSeason(season, year) {
  const order = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];
  const i = order.indexOf(season);
  return i === 3 ? { season: 'WINTER', year: year + 1 } : { season: order[i + 1], year };
}

export const SEASON_LABEL = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer', FALL: 'Fall' };

export function seasonLabel(season, year) {
  return `${SEASON_LABEL[season] || season} ${year}`;
}

/** Local YYYY-MM-DD (never use toISOString here: it shifts across UTC). */
export function ymd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseYmd(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

export const DAY_LONG = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "FRIDAY, DEC 5" */
export function dayHeading(date) {
  return `${DAY_LONG[date.getDay()]}, ${MONTHS[date.getMonth()].toUpperCase()} ${date.getDate()}`;
}

/** "11:30 AM" from "11:30" + ampm handled at save time (24h stored). */
export function timeLabel(hhmm) {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const to12 = (h24) => (h24 % 12 === 0 ? 12 : h24 % 12);
export const from12 = (h12, pm) => (h12 % 12) + (pm ? 12 : 0);

export const initialsOf = (title) =>
  String(title || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export function debounce(fn, ms = 320) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
