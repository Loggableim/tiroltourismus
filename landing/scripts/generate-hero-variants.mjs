// Erzeugt responsive Hero-Varianten aus den 2560er-Mastern in public/hero/.
// Läuft als `prebuild` vor `astro build` (siehe package.json), die Varianten
// landen dadurch automatisch im Deploy. Bestehende Dateien werden nicht
// überschrieben (idempotent, hält wiederholte Builds schnell).
//
// Master:  NN-2560.jpg  (NN = 01..06, siehe src/data/hero-photos.json)
// Ziel:    NN-{640,1024,1600}.{avif,webp,jpg}
// Die 2560er-Varianten (avif/webp/jpg) liegen bereits im Repo und bleiben
// die größte Stufe der srcsets in HeroPhoto.astro.
import { readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const heroDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'hero');
const WIDTHS = [640, 1024, 1600];
const FORMATS = [
  { ext: 'avif', encode: (img) => img.avif({ quality: 48, effort: 3 }) },
  { ext: 'webp', encode: (img) => img.webp({ quality: 72 }) },
  { ext: 'jpg', encode: (img) => img.jpeg({ quality: 78, mozjpeg: true, progressive: true }) },
];

const masters = (await readdir(heroDir)).filter((f) => /^\d+-2560\.jpg$/.test(f)).sort();
if (masters.length === 0) {
  console.error(`[hero] keine Master (NN-2560.jpg) in ${heroDir} gefunden`);
  process.exit(1);
}

let made = 0;
let skipped = 0;
for (const master of masters) {
  const stem = master.replace(/-2560\.jpg$/, '');
  const src = path.join(heroDir, master);
  for (const w of WIDTHS) {
    for (const { ext, encode } of FORMATS) {
      const out = path.join(heroDir, `${stem}-${w}.${ext}`);
      if (existsSync(out)) { skipped++; continue; }
      await encode(sharp(src).resize({ width: w, withoutEnlargement: true })).toFile(out);
      const { size } = await stat(out);
      console.log(`[hero] ${path.basename(out)} ${(size / 1024).toFixed(0)} KiB`);
      made++;
    }
  }
}
console.log(`[hero] fertig: ${made} Varianten erzeugt, ${skipped} bereits vorhanden`);
