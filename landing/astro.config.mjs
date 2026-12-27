import { defineConfig } from 'astro/config';

// Landing/Hub-Projekt für tiroltourismus.com
// Reduzierte SEO-Landing mit Sprach-Links zu den Subdomains + Vote für soon-Sprachen.
export default defineConfig({
  site: 'https://tiroltourismus.com',
  output: 'static',
  compressHTML: true,
  build: {
    assets: 'assets',
    // CSS ist klein (~3 KiB): immer inlinen, sonst blockiert die externe
    // /assets/index.*.css als render-blockierende Anfrage FCP/LCP.
    inlineStylesheets: 'always',
  },
});
