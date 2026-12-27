# Performance-Fixes Landing (Apex) – 2026-12-27

Anlass: Lighthouse-Reports von Cid (27.12.2026) für tiroltourismus.com (Apex-Landing):
render-blockierende Anfragen (~740 ms), Hero-Bilder 649–980 KiB als 2560er-JXL,
Font-Kette über fonts.googleapis.com/fonts.gstatic.com.

## Ist-Zustand (vorher)

- **Fonts:** `landing/src/pages/index.astro` lud Bebas Neue + Montserrat (400/600/700)
  als normales, render-blockierendes Google-Fonts-Stylesheet (750 ms in der
  kritischen Kette, woff2-Dateien danach seriell von fonts.gstatic.com).
- **CSS:** Astro lieferte die Seiten-Styles als externe `/assets/index.*.css`
  (2,8 KiB) aus – render-blockierend.
- **Hero:** `HeroPhoto.astro` baute das Bild per JS, ausschließlich in 2560 px
  Breite, Formatreihenfolge JXL → AVIF → WebP, JPG-Fallback, ohne
  width/height am `<img>`. Alle 6 Fotos (01–06) existieren nur als
  `NN-2560.{avif,jpg,jxl,webp}`. JXL ist die größte Variante
  (01: 649 KiB, 06: 979 KiB) und wird von Chrome/Firefox nicht unterstützt.
- Die Sprach-Subdomains (Haupt-Site, `src/layouts/BaseLayout.astro`) waren
  bereits optimiert (Fonts nicht-blockierend, Critical CSS inline) und sind
  nicht Teil dieses PRs.

## Umgesetzt

1. **Responsive Hero-Varianten für den kompletten Satz (01–06):**
   `landing/scripts/generate-hero-variants.mjs` (sharp, `prebuild`-Schritt)
   erzeugt aus den 2560er-JPG-Mastern die Breiten 640/1024/1600 in
   AVIF/WebP/JPG; die vorhandenen 2560er bleiben die größte Stufe.
   Keine neuen Binärdateien im Repo nötig – Erzeugung läuft im CI-Build.
2. **HeroPhoto.astro:** `<picture>` mit `srcset` (640/1024/1600/2560w,
   `sizes="100vw"`) für AVIF und WebP, JPG-srcset + `-1024.jpg` als Fallback,
   **kein JXL mehr**, explizite `width`/`height` aus den echten
   Master-Abmessungen (neu in `hero-photos.json`: 2560×1706, Foto 04:
   2560×1600, Foto 05: 2560×1448), Preload jetzt mit
   `imagesrcset`/`imagesizes` statt der fixen 2560er-AVIF.
3. **Fonts nicht mehr render-blockierend:** gleiches Muster wie im
   Haupt-Layout – `preload as="style"` + Stylesheet mit `media="print"` +
   onload-Swap + `<noscript>`-Fallback. `display=swap` gilt für alle
   Landing-Schriften (Bebas Neue, Montserrat). Zusätzlich die
   metrik-gleichen Fallback-`@font-face`-Regeln des Haupt-Layouts
   übernommen (gegen Swap-CLS).
4. **CSS inlined:** `inlineStylesheets: 'always'` in
   `landing/astro.config.mjs` – keine externe CSS-Anfrage mehr.

## Vorher/Nachher (gemessen, lokaler Build)

| Größe | Vorher | Nachher |
|---|---|---|
| Hero mobil (≤640w, AVIF) | 254–533 KiB (2560er-AVIF) bzw. 649–980 KiB (JXL) | **6–38 KiB** (640er-AVIF) |
| Hero Tablet/Retina (1024w, AVIF) | wie oben | **74–107 KiB** |
| Hero Desktop (Anzeige 1411px → 1600w, AVIF) | 649–980 KiB | **168–265 KiB** |
| Externe CSS-Anfrage | `/assets/index.*.css`, 2,8 KiB, blockierend | **entfällt** (CSS inline im HTML) |
| Google-Fonts-CSS | blockierend, ~750 ms | asynchron (media-Trick) + Preload, `display=swap` |

Build lokal verifiziert: `npm install && npm run build` in `landing/`
grün, 54 Varianten erzeugt, dist-HTML ohne JXL-Referenz und ohne
externe CSS-Datei. Kein neuer Lighthouse-Lauf (erst nach Deploy möglich).

## Bewusst nicht angefasst / offen

- **Google-Ad-Skripte** (pagead2.googlesyndication.com,
  fundingchoicesmessages.google.com): Unused JS (~165 KiB) und deren
  Cache-TTL sind Drittanbieter-Vorgaben, von der Site nicht beeinflussbar.
- **Font-Self-Hosting (Bebas Neue/Montserrat):** Das Repo hostet bereits
  Inter, Space Grotesk, Plus Jakarta Sans und Instrument Serif selbst
  (`landing/public/fonts/`, inkl. OFL-Lizenzen). Für Bebas Neue
  (latin, 400) und Montserrat (latin, 400/600/700) fehlen die woff2-Dateien
  (~15–35 KiB/Stück, OFL). Sie können über den GitHub-Connector nicht
  gepusht werden (nur UTF-8-Textdateien) – bitte per direktem Git-Push
  nach `landing/public/fonts/` legen, danach lässt sich das
  Google-Fonts-Stylesheet durch lokale `@font-face`-Regeln mit
  `font-display: swap` ersetzen. Bis dahin: asynchrones Laden + swap.
- **Haupt-Site:** Dort bleibt es bei `display=optional` für
  Bebas/Montserrat (bewusste Anti-CLS-Entscheidung im BaseLayout);
  die Sprach-Art-Fonts nutzen bereits `display=swap`.
- Die JXL-Dateien bleiben im Repo, werden von der Landing aber nicht
  mehr referenziert (können später gelöscht werden, ~3,6 MB).
