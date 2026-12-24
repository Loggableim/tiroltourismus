# Duplikat-Slugs Sehenswürdigkeiten — kanonische Wahl + 301 (Batch 1)

Stand: 2026-12-23, Basis `master` 8df3e53; am 2026-12-24 gegen `master`
f99d64b (nach AdSense #300/#301, Content #302/#303) erneut verifiziert:
alle 20 Duplikat- und 16 kanonischen Slugs existieren in allen 8 Sprachen,
Diff gegen aktuellen master rein additiv. Quelle des Inventars: stündliche
Content-Sammlung 2026-12-23 (Entwürfe Sehenswürdigkeiten 1–14, Log), gegen den
Repo-Bestand verifiziert (alle Slugs unten existieren in allen 8 Sprachen
de/en/fr/cs/nl/it/es/zh, kanonische Einträge `status: published`).

**Status: Draft, nicht mergen ohne QA (siehe Checkliste unten).**
Nichts wird gelöscht: Duplikat-Dateien bleiben erhalten, sie werden nur
ausgeblendet (`src/data/_hidden-duplikate.json`) und per 301 auf den
kanonischen Slug geleitet (`public/_redirects`, statische Regeln vor den
Splat-Regeln). Reversibel durch Entfernen der beiden Einträge.

## Warum der kurze Alt-Schema-Slug kanonisch ist

Die Duplikate sind fast durchgehend ein zweites, kürzeres Schema
(`title`/`highlights`/`preise`, ca. 61–72 Wörter, langer Keyword-Slug).
Das Detail-Template (`src/pages/[...locale]/sehenswuerdigkeiten/[slug].astro`)
und `buildPageTitle` lesen aber `name`, `koordinaten`, `preis`,
`oeffnungszeiten`, `webseite`, `tags` — Felder, die nur der Alt-Schema-Eintrag
hat (ca. 355–371 Wörter, kurzer Slug). Die Duplikat-Seiten rendern daher
heute ohne H1-Namen und mit Seitentitel nur „tiroltourismus“, ohne Karte,
Info-Grid und JSON-LD-Namen. SEO-Konsolidierung auf den kurzen,
vollständig gerenderten Slug ist deshalb die einzig sinnvolle Richtung;
die neuen Beschreibungstexte aus der Content-Sammlung gehören bei
Übernahme in den kanonischen Eintrag, nicht in den Duplikat-Slug.

## Batch 1: 20 Duplikat-Slugs → 16 kanonische Slugs

| Duplikat (301, ausgeblendet) | Kanonisch |
|---|---|
| area-47-oetztal-action-park | area-47 |
| bergisel-sprungschanze-innsbruck-stadion | bergisel-schanze |
| augustiner-museum-rattenberg-tirol | augustiner-museum-rattenberg |
| erlebnispark-hoeg-serfaus-almerlebnis | erlebnispark-hoeg-serfaus |
| feuerwerk-holz-erlebniswelt-fuegen | feuerwerk-fuegen |
| kaiserjaeger-museum-bergisel-innsbruck | kaiserjaegermuseum |
| kaiserjaegermuseum-innsbruck | kaiserjaegermuseum |
| alpenzoo-innsbruck-tirol-wildtiere | alpenzoo-innsbruck |
| alpenzoo-innsbruck-tirol-tiere | alpenzoo-innsbruck |
| galitzenklamm-lienz-osttirol-wasserschaupfad | galitzenklamm |
| swarovski-kristallwelten-wattens-erlebnis | swarovski-kristallwelten |
| wallfahrtskloster-maria-waldrast-brenner | kloster-maria-waldrast |
| alpinarium-galtuer-ausstellung-gedenkstaette | alpinarium-galtuer |
| hungerburgbahn-innsbruck-nordkette-stationen | hungerburgbahn |
| innsbrucker-stadtturm-panoramablick | stadtturm-innsbruck |
| erlebnis-sennerei-zillertal-mayrhofen-kaeserei | erlebnis-sennerei-zillertal |
| erlebnis-sennerei-zillertal-mayrhofen | erlebnis-sennerei-zillertal |
| schloss-matzen-reith-tirol-schlosspark | schloss-matzen |
| schloss-matzen-reith | schloss-matzen |
| tiroler-holzmuseum-auffach-wildschoenau-kunst | tiroler-holzmuseum-auffach |

Keine internen Hart-Referenzen auf diese 20 Slugs in orte/regionen/
magazin/erlebnisse/pages/sections gefunden (git grep, 2026-12-23).
Listen, Suche, Related und Sitemap laufen über `readCollection` /
`isHiddenSlug` und verlieren die Duplikate automatisch.

## QA vor Merge (Blocker)

1. **Kanonische Metadaten korrigieren**, wo der Alt-Eintrag falsch liegt
   und das Duplikat/der Entwurf die besseren Daten hat — sonst
   konsolidiert der 301 auf falsche Angaben. Bekannt u. a.:
   `area-47` Ort Umhausen/Koordinaten (Duplikat: Ötztal-Bahnhof),
   `alpenzoo-innsbruck` Koordinaten (47.2654/11.3928 vs. 47.2811/11.3989),
   Region-Widersprüche bei augustiner-museum-rattenberg (kufstein vs.
   alpbachtal), erlebnispark-hoeg-serfaus (landeck vs. serfaus-fiss-ladis),
   swarovski-kristallwelten (innsbruck vs. hall-wattens),
   schloss-matzen / tiroler-holzmuseum-auffach (kufstein vs. alpbachtal),
   galitzenklamm Ort Leisach vs. Amlach. Korrektur in allen 8 Sprachen,
   mit Quellen, eigener Content-PR oder vor diesem Merge.
2. Gates: `npm run test:content`, `npm run check:content -- --no-network`,
   `npm run build` (Layout-/Lib-Änderung in `src/lib/hidden.js`).
3. Nach Deploy stichprobenartig prüfen: Duplikat-URL → 301 → kanonische
   URL (mit/ohne Slash, mind. de + en + cn), kanonische Seite in Sitemap,
   Duplikat nicht mehr in Sitemap/Suche/Liste. Apex-Sprachprefix
   (`/en/sehenswuerdigkeiten/<duplikat>`) läuft wie bei den fakt-02-Regeln
   über zwei Hops (Prefix-Splat → Subdomain, dort 301) — akzeptiert oder
   Prefix-Regeln ergänzen.
4. Search Console: Duplikat-URLs waren indexierbar; 301 ist gesetzt,
   keine weitere Aktion, aber Indexierung der kanonischen Slugs beobachten.

## Bewusst nicht in Batch 1 (Entscheidung/QA nötig)

- **Abgrenzung statt Duplikat:** Stuibenfall Klettersteig vs. Wasserfallweg,
  Tirol Panorama vs. Kaiserjägermuseum (Gesamthaus), Glungezerbahn vs.
  Kugelwald, Schlegeis Alpenstraße/Staumauer/Speicher, Hintertuxer
  Gletscher vs. Natur Eis Palast, Zillertalbahn Dampfzug vs. Linie,
  Burgenwelt/Burgruine Ehrenberg, Tiefenbachklamm-Einstiege
  Kramsach/Brandenberg, Timmelsjoch Straße vs. Passmuseum.
- **Beide Einträge im Kurz-Schema** (kein rendernder kanonischer Eintrag):
  Badesee Weißlahn (`badesee-weisslahn-terfens-natursee` /
  `-silberregion`) — erst Schema/`name` fixen, dann zusammenführen.
- **Umbenennung:** Planetarium Schwaz → YOUR DOME Tirol (neuer Slug +
  Redirects beider Alt-Slugs entscheiden), Erlebnistherme → Therme
  Zillertal.
- **Nicht Tirol:** Krimmler Wasserfälle (Salzburg) — Verbleib entscheiden,
  dann ggf. Nicht-Tirol-Liste statt Duplikat-Redirect.
- **Verwechslungsgefahr, keine Duplikate:** `alpinarium` = Imst (nicht
  Galtür), `stadtturm-rattenberg`, `hotel-aqua-dome` (Unterkunft).
- Weitere klare Gruppen für Batch 2+ stehen in den Entwürfen 4–14
  (u. a. Aqua Dome, Hohe Salve, Kaunertaler Gletscherstraße, Schloss
  Landeck/Lengberg/Fernstein, Stift Stams, Alpenblumengarten, Blindsee,
  Hintersteiner See, Riedel, Museum Grünes Haus, Tiroler
  Volkskunstmuseum, highline179, Grassmayr, Burg Bruck/Heinfels/
  Biedenegg/Laudegg, Ellmis Zauberwelt, Vitalpinum, Zugspitze).
  Pro Batch: eine Collection, max. 10–20 Slugs (AGENTS.md).

## QA-Auflösung 2026-12-24 (vor Merge #304)

1. **Metadaten korrigiert** (alle Sprachvarianten inkl. hu/pl/sk, Quellen in `sources` ergänzt):
   - `area-47`: Ort Umhausen → Ötztal-Bahnhof, Koordinaten 47.1379/10.9299 → 47.2288/10.8445 (offizielle Adresse Ötztaler Achstraße 1, 6430 Ötztal-Bahnhof, https://www.area47.at/impressum/).
   - `alpenzoo-innsbruck`: Koordinaten 47.2654/11.3928 (Stadtzentrum) → 47.2812/11.3981 (Weiherburggasse 37a, https://alpenzoo.at/impressum/).
   - `galitzenklamm`: Ort Leisach → Amlach, Koordinaten 46.8094/12.7492 → 46.7994/12.7443 (Galitzenklamm 3, 9908 Amlach, TVB Osttirol https://www.osttirol.com/familie/ausflugsziele/galitzenklamm).
   - **Region-Werte bewusst unverändert:** Die kanonischen Werte (kufstein, landeck, innsbruck) entsprechen der 14-Regionen-Taxonomie der Site (`src/data/regionen/`, Bezirksebene; Rattenberg/Reith/Wildschönau = Bezirk Kufstein, Serfaus = Bezirk Landeck, Wattens = Bezirk Innsbruck-Land). Die Duplikat-Werte (alpbachtal, serfaus-fiss-ladis, hall-wattens) sind feinere Tourismusregionen ohne eigene Regionsseite; eine Umstellung würde die Einträge von ihren Regionsseiten abkoppeln.
2. **Gates:** Content Gate (offline, blocking) + (network, advisory) in CI grün; nach Metadaten-Fix erneut prüfen. Lokaler Build weiterhin nicht im fremden Checkout.

## Batch 2: 18 Duplikat-Slugs → 14 kanonische Slugs (2026-12-24, Draft)

Gleiches Muster wie Batch 1 (#304, gemerged/live): 301 in
`public/_redirects`, Ausblendung via `src/data/_hidden-duplikate.json`,
Dateien bleiben erhalten (reversibel). Alle 18 Duplikat- und 14
kanonischen Slugs existieren in allen 8 Sprachen (de/en/fr/cs/nl/it/es/zh),
kanonische Einträge `status: published` im Alt-Schema (mit `name`/
`koordinaten`), Duplikate im Kurztext-Schema ohne `name`. Quelle:
Duplikat-Audits der Content-Entwürfe Sehenswürdigkeiten 6–10
(2026-12-23), gegen Repo-Bestand verifiziert. Keine Content-/Metadaten-
Änderung in diesem PR.

| Duplikat (301, ausgeblendet) | Kanonisch |
|---|---|
| aqua-dome-therme-laengenfeld-wellness | aqua-dome |
| aqua-dome-therme-laengenfeld | aqua-dome |
| braukunst-haus-zillertal-bier-zell | braukunst-haus-zell |
| hohe-salve-hopfgarten-aussichtsberg | hohe-salve |
| kaunertaler-gletscherstrasse-panoramaweg | kaunertaler-gletscherstrasse |
| vitalpinum-thal-assling-erlebnisgarten | vitalpinum-thal |
| burg-heinfels-museum-osttirol | burg-heinfels |
| burg-heinfels-osttirol | burg-heinfels |
| wettersteingebirge-zugspitze-panoramawelt | zugspitze |
| glockengiesserei-grassmayr-museum-innsbruck | grassmayr-glockenmuseum |
| burg-bruck-museum-lienz-osttirol | burg-bruck |
| ellmis-zauberwelt-hartkaiser-ellmau-berg | ellmis-zauberwelt-ellmau |
| ellmis-zauberwelt-hartkaiser-ellmau | ellmis-zauberwelt-ellmau |
| schloss-fernstein-fernpass-nassereith | schloss-fernsteinsee |
| schloss-landeck-museum-kulturzentrum | burg-landeck |
| schloss-landeck-museum | burg-landeck |
| schloss-lengberg-nikolsdorf-osttirol | schloss-lengberg |
| burg-laudegg-ladis-tirol | burg-laudegg |

Hinweise/QA vor Merge:
- Region-Werte der kanonischen Einträge (u. a. `kufstein`, `landeck`,
  `ausserfern`) entsprechen der 14-Regionen-Taxonomie (Bezirksebene,
  siehe QA-Auflösung Batch 1); feinere Tourismusregionen der Duplikate
  werden nicht übernommen. Ausnahme prüfen: `schloss-fernsteinsee`
  Region `ausserfern`, obwohl Nassereith Bezirk Imst ist — Korrektur
  ggf. eigener Content-PR mit Quelle.
- `hotel-aqua-dome` ist der getrennte Unterkunfts-Eintrag, kein Duplikat.
- Gates: Content Gate + Tests in CI; nach Deploy 301-Stichproben
  (de + en + cn), Sitemap ohne Duplikate.

Bewusst nicht in Batch 2 (Cid-Entscheidung/QA nötig):
- highline179 (`highline179-haengebruecke-reutte` /
  `-ehrenberg`): beide Einträge im Neu-Schema ohne `name`/`koordinaten`
  — erst kanonischen Eintrag ins Alt-Schema überführen, dann redirecten.
- Abgrenzungsfälle: Stuibenfall, Schlegeis, Hintertux/Natur Eis Palast,
  Glungezer/Kugelwald, Tiefenbachklamm-Einstiege, Timmelsjoch,
  Zillertalbahn, Burgenwelt/Burgruine Ehrenberg, Nordkette/Hafelekar.
- Umbenennungen: Planetarium Schwaz → YOUR DOME, Erlebnistherme →
  Therme Zillertal. Nicht Tirol: Krimml (Salzburg). Badesee Weißlahn
  (beide Neu-Schema).
- Weitere klare Gruppen für Batch 3+: Stift Stams, Alpenblumengarten,
  Blindsee, Hintersteiner See, Riedel, Museum Grünes Haus, Tiroler
  Volkskunstmuseum, Burg Biedenegg, Schloss Wiesberg/Mentlberg/Rotholz,
  Zammer Lochputz, Tristacher See, Kaiserklamm, Hofburg, Kundler Klamm,
  Festung Kufstein, Haldensee, Hexenwasser, Lanser See, Museum Tiroler
  Bauernhöfe, Silberbergwerk Schwaz.
