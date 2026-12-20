// OAuth callback: reads the token from the URL fragment, then clears it from history.
import { shell, brandHeader } from '../ui.js';
import { readCallbackToken, beginLogin } from '../auth.js';
import { adoptToken } from '../store.js';
import { esc } from '../lib.js';

export default {
  render(ctx) {
    const html = shell({
      active: '',
      header: brandHeader(),
      mainClass: 'px-page-margin pt-section items-center justify-center',
      nav: false,
      body: `
      <div id="callback-body" class="w-full flex flex-col items-center gap-gutter-md text-center">
        <div class="w-16 h-16 rounded-full bg-dark-primary-container/30 border border-dark-primary/30 flex items-center justify-center">
          <span class="material-symbols-outlined text-display-lg text-dark-primary animate-spin" aria-hidden="true">progress_activity</span>
        </div>
        <h1 class="font-headline text-headline-md text-dark-on-surface">Connecting to AniList…</h1>
        <p class="font-body text-body-md text-dark-on-surface-variant">Verifying your account.</p>
      </div>`,
    });
    return { html, mount };
  },
};

async function mount(root) {
  const body = root.querySelector('#callback-body');
  // On Android, URL fragments are stripped by intent filters. The deep link
  // handler in main.js persists the hash to localStorage and passes it through
  // the navigation URL as a fallback.
  const storedHash = localStorage.getItem('kuraani:oauth_hash');
  localStorage.removeItem('kuraani:oauth_hash');
  const parsed = readCallbackToken() || (storedHash ? readCallbackToken(storedHash) : null);

  if (!parsed) {
    body.innerHTML = `
      <span class="material-symbols-outlined text-display-lg text-dark-error" aria-hidden="true">link_off</span>
      <h1 class="font-headline text-headline-md text-dark-on-surface">No login token found</h1>
      <p class="font-body text-body-md text-dark-on-surface-variant max-w-[38ch]">The callback URL does not contain an access token. Start the login again, or keep browsing as a guest.</p>
      <button type="button" id="retry-login" class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">Try again</button>
      <a href="/discover" data-link class="font-label text-label-md text-dark-primary underline">Back to Discover</a>`;
    body.querySelector('#retry-login')?.addEventListener('click', () => beginLogin());
    return;
  }

  if (parsed.error) {
    body.innerHTML = `
      <span class="material-symbols-outlined text-display-lg text-dark-error" aria-hidden="true">error</span>
      <h1 class="font-headline text-headline-md text-dark-on-surface">AniList login failed</h1>
      <p class="font-body text-body-md text-dark-on-surface-variant max-w-[38ch]">${esc(`Error: ${parsed.error}${parsed.description ? ` — ${parsed.description}` : ''}${parsed.hint ? ` · ${parsed.hint}` : ''}`)}</p>
      <button type="button" id="retry-login" class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">Try again</button>
      <a href="/discover" data-link class="font-label text-label-md text-dark-primary underline">Continue as guest</a>`;
    body.querySelector('#retry-login')?.addEventListener('click', () => beginLogin());
    return;
  }

  // Never keep the token in the address bar or history.
  history.replaceState({}, '', '/auth/callback');

  try {
    const user = await adoptToken(parsed.token, parsed.expiresIn);
    body.innerHTML = `
      <span class="material-symbols-outlined text-display-lg text-dark-primary" aria-hidden="true">check_circle</span>
      <h1 class="font-headline text-headline-md text-dark-on-surface">Connected as ${esc(user?.name || 'AniList user')}</h1>
      <p class="font-body text-body-md text-dark-on-surface-variant">Your watchlist is syncing now.</p>
      <a href="/profile" data-link class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">View profile</a>`;
    setTimeout(() => { location.assign('/profile'); }, 900);
  } catch (err) {
    body.innerHTML = `
      <span class="material-symbols-outlined text-display-lg text-dark-error" aria-hidden="true">error</span>
      <h1 class="font-headline text-headline-md text-dark-on-surface">Couldn't connect</h1>
      <p class="font-body text-body-md text-dark-on-surface-variant max-w-[38ch]">${esc(err.message || 'AniList rejected the token.')}</p>
      <button type="button" id="retry-login" class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">Try again</button>
      <a href="/discover" data-link class="font-label text-label-md text-dark-primary underline">Continue as guest</a>`;
    body.querySelector('#retry-login')?.addEventListener('click', () => beginLogin());
  }
}
