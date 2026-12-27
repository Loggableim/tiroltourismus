# Agent Readiness: llms.txt + ARD-Manifest (2026-12-27)

Anlass: Chrome-Lighthouse-Kategorie „Agentic Browsing" (Chrome 150+, Lighthouse 13.x)
meldete für tiroltourismus.com:

- „llms.txt-Datei entspricht nicht den Empfehlungen – Received an HTML page instead
  of the llms.txt file"
- „ARD-Manifest ist ungültig"
- WebMCP-Audits „nicht bewertet" (nicht anwendbar ohne WebMCP-Origin-Trial)

## Live-Befund vor dem Fix (2026-12-27, curl)

| Prüfpunkt | Ergebnis |
|---|---|
| `https://tiroltourismus.com/llms.txt` (Apex) | **200, text/html** – Landingpage als Fallback statt Datei → Audit-Fail |
| `https://de.tiroltourismus.com/llms.txt`, `en.…` | 404-HTML-Seite (Datei existiert nicht) |
| `https://tiroltourismus.com/.well-known/ard.json` | **200, text/html** – Landingpage; wird vom Audit als JSON geparst → „ungültig" |
| `https://tiroltourismus.com/.well-known/ai-catalog.json` | **200, text/html** – gleicher Fallback |
| `robots.txt` (Apex + Subdomains) | 200 text/plain, ohne `Agentmap:`-Zeile |

Ursache: Es gab weder eine `llms.txt` noch ein ARD-Manifest im Repo. Das
Apex-Landing-Projekt beantwortet unbekannte Pfade mit der Startseite (200/HTML),
die Sprachprojekte mit ihrer 404-Seite.

## Was ist ARD?

ARD = **Agentic Resource Discovery**, offene Spezifikation
(agenticresourcediscovery.org, Apache 2.0, von u. a. Google/Microsoft/Hugging Face;
v1.0 „Release" vom 17.12.2026, baut auf dem AI-Catalog-Datenmodell auf).
Ein Manifest unter `/.well-known/ard.json` (v1.0 liest zusätzlich
`/.well-known/ai-catalog.json`) listet die agentisch nutzbaren Ressourcen einer
Domain (MCP-Server, A2A-Agenten, Skills, APIs, Datenartefakte) als `entries` mit
`identifier` (`urn:air:<publisher>:<namespace>:<name>`), `displayName`, `type`
(Media Type) und genau einem von `url`/`data`, empfohlen 2–5
`representativeQueries` je Eintrag.

Das Lighthouse-Audit `ard-schema` validiert gegen eine JS-Portierung der
ARD-v0.91-Conformance-Suite (Chrome-Doku „ard.json", Stand 2026-10-20):
Fehler = ungültiges JSON/Schema, fehlende Pflichtfelder, kaputte URN, `url`+`data`
zugleich oder keins von beiden. Warnungen (0.9 Teilpunkte) u. a. für fehlende
`representativeQueries` oder Legacy-Pfade. Entdeckt wird das Manifest über
`Agentmap:` in der robots.txt, `<link rel="ard">`, `Link:`-Header oder direkt
unter `/.well-known/ard.json`. Ohne Manifest ist das Audit „nicht anwendbar" –
der Ist-Zustand (HTML-Fallback mit 200) ist dagegen ein aktiver Fail.

## Änderungen dieses PR

Neuer Branch `spark/tirol-agent-readiness-2026-12-27`, Basis master inkl. #310.

1. **`public/llms.txt` + `landing/public/llms.txt`** (identisch): llms.txt nach
   der Empfehlung von llmstxt.org – H1 nur mit Site-Namen, Blockquote-Kurzbeschreibung,
   H2-Abschnitte mit Markdown-Links: 8 Sprach-Startseiten, Hauptkategorien
   (Regionen, Orte, Sehenswürdigkeiten, Unterkünfte, Gastro, Camping, Events,
   Erlebnisse, Magazin) auf Deutsch und Englisch, maschinenlesbare Ressourcen,
   Optional-Abschnitt. Die Haupt-`public/`-Datei wird in jeden Sprach-Build
   kopiert, die `landing/`-Datei bedient den Apex.
2. **`public/.well-known/ard.json` + `ai-catalog.json`** und
   **`landing/public/.well-known/ard.json` + `ai-catalog.json`** (je identisch):
   gültiges ARD-Manifest mit drei ehrlichen Einträgen auf real existierende,
   agentenlesbare Ressourcen der Domain:
   - llms.txt-Guide (`application/agent-skills+md` – in ARD v1.0 gelisteter Typ
     für ein Skill-/Guide-Dokument in Markdown; der llms.txt ist das
     Markdown-Guide-Dokument der Domain für LLM-Agenten),
   - Sitemap-Index (`application/xml`),
   - deutscher Suchindex (`application/json`, maschinenlesbares Datenartefakt).
   Jeder Eintrag mit URN, Display Name und 3 `representativeQueries`.
   Die Site betreibt **keinen** MCP-Server, A2A-Agenten oder eine öffentliche
   API – entsprechend werden keine solchen Ressourcen vorgetäuscht.
3. **`public/robots.txt` + `landing/public/robots.txt`**: eine Zeile ergänzt –
   `Agentmap: https://tiroltourismus.com/.well-known/ard.json`
   (Discovery-Mechanismus nach ARD §5.1). Sonst unverändert.

Keine Änderung an `_routes.json` nötig: `_routes.json` lässt im Hauptprojekt wie
im Landing nur `/api/*` durch die Functions laufen; statische Dateien aus
`public/` werden von Cloudflare Pages direkt ausgeliefert (`.txt` als
text/plain, `.json` als application/json). Entscheidend ist, dass die Dateien
im Build landen – bisher fehlten sie, daher der Fallback.

## Validierung (lokal, vor Push)

- llms.txt: beginnt mit `# ` (H1), enthält Markdown-Links, > 50 Zeichen;
  **alle verlinkten URLs per HTTP geprüft (200 nach Redirects)**.
- ard.json/ai-catalog.json: JSON parsebar; Regel-Check gegen die
  Chrome-/v0.91-Kriterien (entries-Array, Pflichtfelder, URN-Format, genau
  eines von url/data, representativeQueries 2–5 Strings, wohlgeformte
  Media Types) – Skript im Arbeitsordner `validate.py`.
- Content Gate läuft als CI auf dem PR.

Nach dem Merge live zu verifizieren (Apex + 2 Sprach-Subdomains):
`curl -sI /llms.txt` → 200 text/plain, Inhalt Markdown;
`curl -s /.well-known/ard.json` → 200 application/json, Inhalt = Manifest;
danach Lighthouse „Agentic Browsing" erneut laufen lassen.

Restrisiko: Ob Astro/Vite das Dot-Verzeichnis `public/.well-known` unverändert
in `dist/` kopiert, zeigt erst der Live-Check nach dem Deploy. Falls nicht,
wäre der Fallback ein statischer Endpoint unter `src/pages/.well-known/`.

## WebMCP-Einordnung (nicht Teil dieses PR)

Die drei WebMCP-Audits sind ohne WebMCP-Origin-Trial bzw. Canary-Flag
grundsätzlich „nicht anwendbar" – das ist der Normalzustand, kein Fehler.
tiroltourismus.com ist eine statische Content-Site ohne Transaktions-Formulare;
die einzige formularähnliche Interaktion ist die On-Site-Suche (GET-basiert).
Deklarative WebMCP-Annotationen (`toolname`/`tooldescription`) wären ein
experimentelles Nice-to-have für genau dieses Suchformular, bringen ohne
registrierte Tools aber keinen Audit-Pass und werden deshalb bewusst **nicht**
eingebaut. Empfehlung: WebMCP erst wieder ansehen, wenn der Standard den
Origin-Trial-Status verlässt.

## Baumansicht für Barrierefreiheit

Das Audit `agent-accessibility-tree` ist kein Format-Thema der Discovery-Dateien,
sondern eine Teilmenge der axe-Core-Regeln (Namen/Labels interaktiver Elemente,
ARIA-Baum-Integrität, Sichtbarkeit). Es wird durch diesen PR nicht verändert;
ein separater axe-Lauf gegen die Start- und Detailseiten ist der richtige
nächste Schritt, falls Cid das wünscht.
