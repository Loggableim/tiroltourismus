/**
 * Ausgeblendete Einträge, sprachübergreifend per Slug:
 * - fakt-02: Nicht-Tirol-Einträge (`_hidden-nicht-tirol.json`, Liste je Collection)
 * - Duplikate: zweiter Eintrag derselben Attraktion (`_hidden-duplikate.json`,
 *   Mapping Duplikat-Slug -> kanonischer Slug, 301 via `public/_redirects`)
 * - Cleanup 2026-12-24: dauerhaft geschlossen / Nicht-Tirol / Phantom-unbelegt /
 *   KI-Fragmente / falsche Kategorie (`_hidden-cleanup.json`,
 *   Mapping Slug -> Grund je Collection, 301 via `public/_redirects`)
 *
 * Ausgeblendete Einträge bekommen keine Seite und erscheinen nicht in
 * Listen, Sitemap, Suche oder Related-Links. Die Datendateien bleiben
 * erhalten, die Ausblendung ist also reversibel.
 */
import fs from 'fs';
import path from 'path';

let _nichtTirol = null;
let _duplikate = null;
let _cleanup = null;

function loadJson(file) {
  try {
    return JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'src/data', file), 'utf-8'),
    );
  } catch {
    return {};
  }
}

/** Kanonischer Slug für einen Duplikat-Slug, sonst null. */
export function duplicateCanonical(collection, slug) {
  if (!_duplikate) _duplikate = loadJson('_hidden-duplikate.json');
  const map = _duplikate[collection];
  if (map && typeof map === 'object' && !Array.isArray(map)) {
    return map[slug] || null;
  }
  return null;
}

export function isHiddenSlug(collection, slug) {
  if (duplicateCanonical(collection, slug)) return true;
  if (!_nichtTirol) _nichtTirol = loadJson('_hidden-nicht-tirol.json');
  const list = _nichtTirol[collection];
  if (Array.isArray(list) && list.includes(slug)) return true;
  if (!_cleanup) _cleanup = loadJson('_hidden-cleanup.json');
  const map = _cleanup[collection];
  return Boolean(map && typeof map === 'object' && !Array.isArray(map) && slug in map);
}
