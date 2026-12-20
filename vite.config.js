import { defineConfig } from 'vite';
import { blaVitePlugin } from 'bla-agents/bundler';

// The AniList OAuth redirect URI is fixed to http://localhost:5173/auth/callback,
// so the dev server must always use that port (strictPort: fail instead of drifting).
export default defineConfig({
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  plugins: [
    blaVitePlugin({
      intensity: 'balanced',
      honeySourceMap: true,
      failBuildOnError: true,
    }),
  ],
});
