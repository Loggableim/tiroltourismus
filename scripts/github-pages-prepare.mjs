// Prepare a static dist/ for GitHub Pages.
// Usage: node scripts/github-pages-prepare.mjs <dist> <custom-domain>
// - writes CNAME + .nojekyll
// - converts public/_redirects (Cloudflare format, copied into dist)
//   into meta-refresh stub pages, because GitHub Pages has no
//   server-side redirects. Only exact-path 301/302 rules without
//   placeholders are converted; anything else is reported.
// - removes _redirects/_headers (ignored by Pages, avoid confusion)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dist, domain] = process.argv.slice(2);
if (!dist || !domain) { console.error('usage: <dist> <domain>'); process.exit(1); }

writeFileSync(join(dist, 'CNAME'), domain + '\n');
writeFileSync(join(dist, '.nojekyll'), '');

const redirectsFile = join(dist, '_redirects');
let converted = 0, skipped = 0;
if (existsSync(redirectsFile)) {
  for (const line of readFileSync(redirectsFile, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const [from, to, code] = t.split(/\s+/);
    if (!from?.startsWith('/') || !to || /[:*]/.test(from) || !['301','302'].includes(code)) { skipped++; continue; }
    const dir = join(dist, from.replace(/\/$/, ''));
    const file = join(dir, 'index.html');
    if (existsSync(file)) { skipped++; continue; } // real page wins
    mkdirSync(dir, { recursive: true });
    const esc = to.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    writeFileSync(file, `<!doctype html><meta charset="utf-8"><title>Redirect</title>` +
      `<link rel="canonical" href="${esc}">` +
      `<meta http-equiv="refresh" content="0; url=${esc}">` +
      `<script>location.replace(${JSON.stringify(to)})</script>` +
      `<a href="${esc}">Weiter</a>\n`);
    converted++;
  }
  rmSync(redirectsFile);
}
if (existsSync(join(dist, '_headers'))) rmSync(join(dist, '_headers'));
console.log(`pages-prepare ${domain}: ${converted} redirect stubs, ${skipped} skipped`);
