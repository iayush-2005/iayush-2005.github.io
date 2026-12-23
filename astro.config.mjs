import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://iayush-2005.github.io',
  trailingSlash: 'always',
  integrations: [sitemap()],
  // One small stylesheet, sent inside the page: no extra request before the first paint.
  build: { inlineStylesheets: 'always' },
  // The usual code colours are too faint for WCAG AA; this theme passes.
  markdown: { shikiConfig: { theme: 'github-dark-high-contrast' } },
  devToolbar: { enabled: false },
});
