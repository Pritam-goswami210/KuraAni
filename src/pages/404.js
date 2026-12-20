// 404 — any unknown path keeps the shell and offers a way back.
import { shell, brandHeader } from '../ui.js';

export default {
  render() {
    return {
      html: shell({
        active: '',
        header: brandHeader(),
        mainClass: 'px-page-margin pt-section items-center justify-center',
        body: `
        <div class="w-full flex flex-col items-center gap-gutter-md text-center">
          <span class="material-symbols-outlined text-display-lg text-dark-primary/70" aria-hidden="true">explore_off</span>
          <h1 class="font-headline text-headline-lg text-dark-on-surface">Page not found</h1>
          <p class="font-body text-body-md text-dark-on-surface-variant max-w-[38ch]">That link doesn't lead anywhere in KuraAni. Everything else is one tap away.</p>
          <a href="/discover" data-link class="px-gutter-lg py-gutter-sm rounded-full bg-dark-primary-container text-dark-on-primary-container border border-dark-primary/40 font-label text-label-lg">Back to Discover</a>
        </div>`,
      }),
      mount() {},
    };
  },
};
