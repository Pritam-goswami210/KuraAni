// Bottom navigation: liquid sliding pill indicator.
//
// Tracks the active tab with a spring-driven pill that stretches while moving
// and settles at its destination. Positioned with transforms (composited) so it
// never shifts layout and stays composited on Android WebViews.
//
// Wired from render(): capturePill() before the shell is swapped, then
// initNavPill() after it, so the indicator survives every full re-render
// without touching each page component.
const NAV_SELECTOR = 'nav[aria-label="Primary navigation"]';
const ACTIVE_SELECTOR = 'a[data-link][aria-current="page"]';
const PILL_CLASS = 'nav-pill';
const ITEM_ACTIVE_CLASS = 'nav-item-active';

let resizeWatcher = false;
// First paint runs before the runtime Tailwind build has laid the nav out, so
// the initial pill is measured one frame later instead of at 0-size layout.
let bootDeferred = false;
// Last measured pill geometry (relative to the nav <ul>). The shell is fully
// re-rendered on navigation, so the new pill is seeded with this position to
// let the CSS transition slide it from the previous tab instead of jumping.
let lastPill = null;

function measurePill(nav) {
  const ul = nav.querySelector('ul');
  const active = nav.querySelector(ACTIVE_SELECTOR);
  if (!ul || !active) return null;
  const ulRect = ul.getBoundingClientRect();
  const aRect = active.getBoundingClientRect();
  return {
    active,
    x: Math.round(aRect.left - ulRect.left),
    y: Math.round(aRect.top - ulRect.top),
    w: Math.round(aRect.width),
    h: Math.round(aRect.height),
  };
}

function applyPill(pill, r) {
  pill.style.setProperty('--pill-x', `${r.x}px`);
  pill.style.setProperty('--pill-y', `${r.y}px`);
  pill.style.setProperty('--pill-w', `${r.w}px`);
  pill.style.setProperty('--pill-h', `${r.h}px`);
}

// Call before the shell is replaced: records where the pill is right now
// (mid-slide included) so the next render's pill starts from the same spot.
export function capturePill(root) {
  const app = root && root.nodeType ? root : document.getElementById('app');
  const pill = app.querySelector(`.${PILL_CLASS}`);
  const ul = pill?.closest('ul');
  if (!pill || !ul) return;
  const ulRect = ul.getBoundingClientRect();
  const pillRect = pill.getBoundingClientRect();
  lastPill = {
    x: Math.round(pillRect.left - ulRect.left),
    y: Math.round(pillRect.top - ulRect.top),
    w: Math.round(pillRect.width),
    h: Math.round(pillRect.height),
  };
}

function positionPill(pill, nav) {
  const r = measurePill(nav);
  if (!r || !pill) return;
  applyPill(pill, r);
  lastPill = { x: r.x, y: r.y, w: r.w, h: r.h };
  markActiveItem(nav, r.active);
}

function markActiveItem(nav, active) {
  nav.querySelectorAll(`.${ITEM_ACTIVE_CLASS}`).forEach((el) => el.classList.remove(ITEM_ACTIVE_CLASS));
  (active.closest('li') || active).classList.add(ITEM_ACTIVE_CLASS);
}

const GLIDE_STRETCH_MS = 170;

// Directional glide: stretch the pill across old + new positions so the
// leading edge reaches the target first, then let the trailing edge catch up.
function glidePill(pill, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) {
    pill.classList.remove('pill-glide');
    applyPill(pill, to);
    return;
  }
  clearTimeout(pill._glideT);
  pill.classList.add('pill-glide');
  pill.style.setProperty('--pill-x', `${Math.min(from.x, to.x)}px`);
  pill.style.setProperty('--pill-y', `${Math.min(from.y, to.y)}px`);
  pill.style.setProperty('--pill-w', `${Math.abs(dx) + to.w}px`);
  pill.style.setProperty('--pill-h', `${Math.abs(dy) + to.h}px`);
  pill._glideT = setTimeout(() => {
    pill.classList.remove('pill-glide');
    applyPill(pill, to);
  }, GLIDE_STRETCH_MS);
}

export function initNavPill(root) {
  const app = root && root.nodeType ? root : document.getElementById('app');
  const nav = app.querySelector(NAV_SELECTOR);

  if (!nav) {
    // Pages without a bottom nav (callback, 404): clear any stale pill.
    document.querySelector(`.${PILL_CLASS}`)?.remove();
    lastPill = null;
    return;
  }

  let pill = nav.querySelector(`.${PILL_CLASS}`);
  if (!pill) {
    if (!lastPill && !bootDeferred) {
      bootDeferred = true;
      requestAnimationFrame(() => initNavPill(app));
      return;
    }

    pill = document.createElement('div');
    pill.className = `${PILL_CLASS} bg-dark-primary-container/30`;
    pill.setAttribute('aria-hidden', 'true');
    pill.style.setProperty('--pill-scale', '1');

    const target = measurePill(nav);
    // Seed the previous position (or the target on first paint) before inserting.
    if (lastPill) applyPill(pill, lastPill);
    else if (target) applyPill(pill, target);

    nav.querySelector('ul')?.prepend(pill);

    if (target) {
      if (lastPill) {
        // Commit the seeded position so the transition animates from it.
        void pill.offsetWidth;
        glidePill(pill, lastPill, target);
      }
      lastPill = { x: target.x, y: target.y, w: target.w, h: target.h };
      markActiveItem(nav, target.active);
    }
  } else {
    positionPill(pill, nav);
  }

  if (!resizeWatcher) {
    window.addEventListener(
      'resize',
      () => {
        const n = document.querySelector(NAV_SELECTOR);
        const p = n?.querySelector(`.${PILL_CLASS}`);
        if (n && p) positionPill(p, n);
      },
      { passive: true },
    );
    resizeWatcher = true;
  }
}
