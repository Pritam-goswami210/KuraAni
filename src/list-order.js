// Shared watch-status ordering for My List (Anime and Movies use the same entries).
// Internal status values come from appStatus() in lib.js:
// plan (Upcoming / Plan to Watch), watching, hold, dropped, completed.
export const WATCH_STATUS_ORDER = ['plan', 'watching', 'hold', 'dropped', 'completed'];

const RANK = new Map(WATCH_STATUS_ORDER.map((status, index) => [status, index]));
const UNKNOWN_RANK = WATCH_STATUS_ORDER.length;

/** Lower number sorts first. Unknown/missing statuses sort last, never throw. */
export function watchStatusRank(status) {
  const rank = RANK.get(status);
  return rank === undefined ? UNKNOWN_RANK : rank;
}

export function compareByWatchStatus(a, b) {
  return watchStatusRank(a?.status) - watchStatusRank(b?.status);
}

/**
 * Returns a new array sorted by watch status:
 * Plan to Watch / Upcoming, Watching, On Hold, Dropped, Completed, unknown.
 * `tieBreak` keeps the existing manual sort inside each status group.
 * mediaId is the final tie-breaker so the order is always deterministic.
 * Input entries and their statuses are never modified.
 */
export function sortByWatchStatus(entries, tieBreak = null) {
  return [...entries].sort((a, b) => {
    const byStatus = compareByWatchStatus(a, b);
    if (byStatus !== 0) return byStatus;
    const byTie = tieBreak ? tieBreak(a, b) : 0;
    if (byTie !== 0) return byTie;
    return (a?.mediaId ?? 0) - (b?.mediaId ?? 0);
  });
}
