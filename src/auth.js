// AniList OAuth — public client, implicit grant. No client secret ever ships to the browser.
// redirect_uri is intentionally NOT sent: AniList's implicit grant rejects it
// ("unsupported_grant_type"). AniList redirects to the URI registered for this
// client ID instead. Register both http://localhost:5173/auth/callback (web dev)
// and kuraani://auth/callback (Android APK) in the AniList developer portal.
import { CLIENT_ID } from './api/anilist.js';

export function loginUrl() {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'token',
  });
  return `https://anilist.co/api/v2/oauth/authorize?${params.toString()}`;
}

export function beginLogin() {
  if (!CLIENT_ID) {
    alert('AniList Client ID is not configured. Set VITE_ANILIST_CLIENT_ID in .env');
    return;
  }
  location.assign(loginUrl());
}

/** Reads #access_token=... from the callback URL. Returns error info when present. */
export function readCallbackToken(hash = location.hash) {
  if (!hash) return null;
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const err = p.get('error');
  const errDesc = p.get('error_description');
  const hint = p.get('hint');
  if (err) return { error: err, description: errDesc, hint };
  const token = p.get('access_token');
  if (!token) return null;
  return { token, expiresIn: Number(p.get('expires_in')) || 31536000 };
}

export { CLIENT_ID };
