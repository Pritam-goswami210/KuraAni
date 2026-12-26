// Pure decision helper for the Android system Back button.
// The router keeps its own in-app history index, so "back" never needs a timer.

const HOME_PATHS = new Set(['/', '/discover']);

export function isHomePath(pathname) {
  return HOME_PATHS.has(pathname || '/');
}

/** History is a dedicated inner section: Back from it always lands on Home. */
export function isHistoryPath(pathname) {
  const p = String(pathname || '');
  return p === '/history' || p.startsWith('/history/');
}

/**
 * Resolve what Android Back should do:
 * - 'exit' when already on Home (normal platform exit)
 * - 'home' from History, or from an inner section with no previous in-app page
 * - 'back' to the previous in-app section otherwise
 */
export function resolveAndroidBack({ pathname = '/', canGoBack = false } = {}) {
  if (isHomePath(pathname)) return 'exit';
  if (isHistoryPath(pathname)) return 'home';
  return canGoBack ? 'back' : 'home';
}
