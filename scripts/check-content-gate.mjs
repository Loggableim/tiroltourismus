#!/usr/bin/env node
/**
 * check-content-gate.mjs
 * Prüft die unter src/data geänderten Dateien eines Branches gegen eine Basis
 * (Standard: origin/master). Ausgabe als Markdown-Tabelle, Exit 1 bei Fehlern.
 *
 * Aufruf: node scripts/check-content-gate.mjs [--base <ref>] [--no-network]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectLeak, walkStrings } from './lib/leak-detect.mjs';
import { SOON_LANGS } from '../src/lib/languages.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = 'src/data';
const LOCALES = ['de', 'cs', 'en', 'es', 'fr', 'it', 'nl', 'zh'];
const BLOCKED_FIELDS = new Set([
  'status', 'featured', 'emoji', 'farbe', 'bilder', 'hero_bild', 'grenzen',
  'koordinaten', 'slug', 'region', 'bezirk', 'hunde', 'title', 'metaDescription', 'text',
]);
const FILLABLE_BLOCKED_FIELDS = new Set(['region']);
// Enge Ausnahme (Cid-Entscheidung 2026-12-24): Eine Korrektur falscher
// Koordinaten ist nur erlaubt, wenn im selben Eintrag eine neue https-Quelle
// in `sources` ergänzt wurde, die die Korrektur belegt. Ohne neue Quelle
// bleibt `koordinaten` wie alle anderen blockierten Felder gesperrt.
// Dieselbe Ausnahme gilt seit dem Cleanup 2026-12-24 für eine nachweislich
// falsche `region` (z. B. Schloss Fernsteinsee/Nassereith: ausserfern -> imst).
export function hasNewHttpsSource(baseData, data) {
  const baseSources = new Set(
    Array.isArray(baseData?.sources) ? baseData.sources.filter((u) => typeof u === 'string') : []
  );
  return Array.isArray(data?.sources) && data.sources.some(
    (u) => typeof u === 'string' && u.startsWith('https://') && !baseSources.has(u)
  );
}
const SOFT_STATUSES = new Set(['403', '429', 'timeout']);
const HARD_STATUSES = new Set(['404', '410']);
const HTTP_TIMEOUT_MS = 15000;
const CONCURRENCY = 12;
const HTML_TAG = /<[a-zA-Z][^>]*>/;

const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
const BASE = baseIdx >= 0 ? args[baseIdx + 1] : 'origin/master';
const NO_NETWORK = args.includes('--no-network');

function git(gitArgs) {
  return execFileSync('git', ['-c', 'core.quotepath=off', ...gitArgs], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function gitShow(ref, file) {
  try {
    return git(['show', `${ref}:${file}`]);
  } catch {
    return null;
  }
}

function changedFiles() {
  const out = git(['diff', '--name-status', '-M', `${BASE}...HEAD`, '--', DATA]);
  const files = [];
  for (const line of out.split('\n').filter(Boolean)) {
    const parts = line.split('\t');
    const status = parts[0][0];
    if (status === 'D') continue;
    const file = parts[parts.length - 1];
    // Interne Registry-/Report-Dateien (Namenspräfix "_") sind keine
    // Collection-Einträge: sie haben weder 8 Sprachvarianten noch `sources`.
    // Beispiel: src/data/_hidden-nicht-tirol.json (fakt-02/Gastro-Deny-List).
    if (isInternalDataFile(file)) continue;
    files.push(file);
  }
  return files;
}

/**
 * Interne Dateien/Verzeichnisse unter src/data, die mit "_" beginnen
 * (z. B. _hidden-nicht-tirol.json, _quality_report.json, _sk_excluded),
 * sind keine Inhalts-Einträge und werden vom Entry-Gate ausgenommen.
 *
 * Ebenfalls ausgenommen sind die Bald-Sprachen (SOON_LANGS: pl, hu, sk,
 * siehe src/lib/languages.js). Sie sind noch nicht veröffentlicht und
 * haben keinen Subdomain-Build; ihre Daten sind vorbereitete Übersetzungen,
 * aber keine Einträge des 8-Sprachen-Vertrags (de, cs, en, es, fr, it, nl, zh).
 * Das Leak-Gate (Prüfung 0) läuft weiterhin über ALLE Dateien inkl. hu/pl/sk.
 */
function isInternalDataFile(file) {
  const rel = path.posix.relative(DATA, file);
  const firstSegment = rel.split('/')[0];
  return firstSegment.startsWith('_') || SOON_LANGS.includes(firstSegment);
}

function splitLocale(file) {
  const rel = path.posix.relative(DATA, file);
  const parts = rel.split('/');
  if (LOCALES.includes(parts[0]) && parts.length > 1) {
    return { locale: parts[0], rest: parts.slice(1).join('/') };
  }
  return { locale: 'de', rest: rel };
}

function localeFilePath(locale, rest) {
  return locale === 'de' ? `${DATA}/${rest}` : `${DATA}/${locale}/${rest}`;
}

function entryName(rest) {
  return rest.replace(/\/index\.json$/, '').replace(/\.json$/, '');
}

function collectStrings(value, key, out) {
  if (typeof value === 'string') {
    out.push({ key, value });
  } else if (Array.isArray(value)) {
    value.forEach((v) => collectStrings(v, key, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collectStrings(v, k, out);
  }
  return out;
}

function isHtmlField(key, value) {
  return key === 'beschreibung' || HTML_TAG.test(value);
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function checkUrl(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', Accept: 'text/html,*/*' },
    });
    res.body?.cancel();
    return String(res.status);
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return 'timeout';
    return `error:${err?.cause?.code || err?.message || 'unknown'}`;
  }
}

async function runPool(items, worker) {
  const results = new Map();
  let next = 0;
  const runners = Array.from({ length: CONCURRENCY }, async () => {
    while (next < items.length) {
      const item = items[next++];
      results.set(item, await worker(item));
    }
  });
  await Promise.all(runners);
  return results;
}

function cell(text) {
  return String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

async function main() {
  try {
    git(['rev-parse', '--verify', BASE]);
  } catch {
    console.error(`Basis-Ref "${BASE}" nicht gefunden.`);
    process.exit(2);
  }

  const files = changedFiles();
  const findings = [];
  const addFinding = (file, entry, check, level, detail) =>
    findings.push({ file, entry, check, level, detail });

  // 0 Leak-Gate: IMMER über ALLE Inhalte (alle Sprachen), nicht nur geänderte Dateien.
  // Meldet Denkspuren/Meta-Text von Übersetzungsmodellen und Wiederholungsschleifen als Fehler.
  const leakWalk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { leakWalk(f); continue; }
      if (!e.name.endsWith('.json')) continue;
      let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
      for (const [p, v] of walkStrings(j)) {
        const why = detectLeak(v);
        if (why) {
          const rel = path.relative(ROOT, f);
          addFinding(rel, entryName(splitLocale(rel).rest), '0 Kein LLM-Leak', 'error', `${p}: ${why}`);
        }
      }
    }
  };
  leakWalk(path.join(ROOT, DATA));
  if (findings.length) {
    for (const f of findings) console.log(`| ${cell(f.file)} | ${cell(f.entry)} | ${f.check} | ${f.level} | ${cell(f.detail)} |`);
    console.error(`Leak-Gate: ${findings.length} Fehler`);
    process.exit(1);
  }

  if (files.length === 0) {
    console.log(`Keine geänderten Dateien unter ${DATA} gegenüber ${BASE}.`);
    process.exit(0);
  }

  const parsed = new Map();
  for (const file of files) {
    const { locale, rest } = splitLocale(file);
    const entry = entryName(rest);
    const abs = path.join(ROOT, file);
    let raw;
    try {
      raw = fs.readFileSync(abs, 'utf8');
    } catch (err) {
      addFinding(file, entry, '1 JSON gültig', 'error', `Datei nicht lesbar: ${err.code}`);
      continue;
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      addFinding(file, entry, '1 JSON gültig', 'error', `Ungültiges JSON: ${err.message}`);
      continue;
    }
    parsed.set(file, { data, locale, rest, entry });

    const siblings = LOCALES.filter((l) => {
      const p = localeFilePath(l, rest);
      return fs.existsSync(path.join(ROOT, p));
    });
    const missing = LOCALES.filter((l) => !siblings.includes(l));
    if (missing.length) {
      addFinding(file, entry, '2 Alle 8 Sprachen', 'error', `Fehlende Sprachen: ${missing.join(', ')}`);
    }

    const baseRaw = gitShow(BASE, file);
    if (baseRaw !== null) {
      let baseData = null;
      try {
        baseData = JSON.parse(baseRaw);
      } catch {
        addFinding(file, entry, '3 Nur Inhaltsfelder', 'error', 'Basis-Version ist kein gültiges JSON');
      }
      if (baseData) {
        const keys = new Set([...Object.keys(baseData), ...Object.keys(data)]);
        for (const key of keys) {
          if (!BLOCKED_FIELDS.has(key) || sameJson(baseData[key], data[key])) continue;
          const baseEmpty = baseData[key] === '' || baseData[key] === null || baseData[key] === undefined;
          const valueFilled = data[key] !== '' && data[key] !== null && data[key] !== undefined;
          if (key in baseData && FILLABLE_BLOCKED_FIELDS.has(key) && baseEmpty && valueFilled) {
            addFinding(file, entry, '3 Nur Inhaltsfelder', 'warn', `Blockiertes Feld aus leerem Wert ergänzt: ${key}`);
          } else if ((key === 'koordinaten' || key === 'region') && key in baseData && hasNewHttpsSource(baseData, data)) {
            addFinding(file, entry, '3 Nur Inhaltsfelder', 'warn', `${key} mit neuer https-Quelle korrigiert`);
          } else if (key in baseData) {
            addFinding(file, entry, '3 Nur Inhaltsfelder', 'error', `Blockiertes Feld geändert: ${key}`);
          } else {
            addFinding(file, entry, '3 Nur Inhaltsfelder', 'warn', `Blockiertes Feld neu ergänzt: ${key}`);
          }
        }
      }
    }

    for (const { key, value } of collectStrings(data, '', [])) {
      if (value.includes('**') && isHtmlField(key, value)) {
        addFinding(file, entry, '4 Kein ** in HTML', 'error', `Feld ${key || '(root)'} enthält "**"`);
      }
    }

    if (!('sources' in data)) {
      addFinding(file, entry, '5 Quellen', 'error', 'Feld sources fehlt');
    } else if (!Array.isArray(data.sources)) {
      addFinding(file, entry, '5 Quellen', 'error', 'sources ist kein Array');
    } else {
      for (const url of data.sources) {
        if (typeof url !== 'string' || !url.startsWith('https://')) {
          addFinding(file, entry, '5 Quellen https', 'error', `Keine https-URL: ${url}`);
        }
      }
    }
  }

  const urlStatus = new Map();
  if (!NO_NETWORK) {
    const urls = [...new Set(
      [...parsed.values()].flatMap(({ data }) =>
        Array.isArray(data.sources) ? data.sources.filter((u) => typeof u === 'string' && u.startsWith('https://')) : []
      )
    )];
    const results = await runPool(urls, checkUrl);
    for (const [url, status] of results) urlStatus.set(url, status);
  }

  for (const [file, { data, entry }] of parsed) {
    if (!Array.isArray(data.sources) || NO_NETWORK) continue;
    const httpUrls = data.sources.filter((u) => typeof u === 'string' && u.startsWith('https://'));
    const statuses = httpUrls.map((u) => [u, urlStatus.get(u)]);
    const hasOk = statuses.some(([, s]) => s && /^2\d\d$/.test(s));
    for (const [url, status] of statuses) {
      if (HARD_STATUSES.has(status)) {
        addFinding(file, entry, '5 HTTP-Status', 'error', `${status} ${url}`);
      } else if (SOFT_STATUSES.has(status)) {
        if (!hasOk) {
          addFinding(file, entry, '5 HTTP-Status', 'error', `${status} ohne 200-Quelle im Eintrag: ${url}`);
        } else {
          addFinding(file, entry, '5 HTTP-Status', 'warn', `${status} (andere Quelle 200): ${url}`);
        }
      } else if (status?.startsWith('error:')) {
        addFinding(file, entry, '5 HTTP-Status', 'error', `${status} (TLS/DNS/Netzwerk) ${url}`);
      } else if (status && !/^2\d\d$/.test(status) && !status.startsWith('3')) {
        addFinding(file, entry, '5 HTTP-Status', 'warn', `${status} ${url}`);
      }
    }
  }

  const errors = findings.filter((f) => f.level === 'error');
  const warns = findings.filter((f) => f.level === 'warn');
  console.log(`# Content-Gate: ${BASE}...HEAD`);
  console.log('');
  console.log(`Geprüfte Dateien: ${files.length} | Fehler: ${errors.length} | Warnungen: ${warns.length} | Netzwerk: ${NO_NETWORK ? 'aus' : 'an'}`);
  console.log('');
  if (findings.length === 0) {
    console.log('Keine Befunde.');
  } else {
    console.log('| Datei | Eintrag | Prüfung | Stufe | Befund |');
    console.log('| --- | --- | --- | --- | --- |');
    for (const f of findings) {
      console.log(`| ${cell(f.file)} | ${cell(f.entry)} | ${cell(f.check)} | ${f.level} | ${cell(f.detail)} |`);
    }
  }
  process.exit(errors.length ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
