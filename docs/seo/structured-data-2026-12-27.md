# Strukturierte Daten: Product Snippets & Merchant Listings (2026-12-27)

Anlass: Google Search Console erwartet für die Site „Product snippets" und
„Händler-Einträge" (Merchant listings). Dieses Dokument hält Audit,
Umsetzung und die ehrliche Grenze fest.

## Ist-Zustand vor diesem PR (Audit, DE-Bestand)

Bereits vorhanden:

- BaseLayout: WebSite + Organization auf jeder Seite.
- Unterkünfte/Camping-Detail: `LodgingBusiness` mit name, description, url,
  telephone, email, image, address (Straße/Ort/Land, **ohne PLZ**), geo.
- Gastro-Detail: generisches `LocalBusiness` (+ servesCuisine).
- Erlebnisse-Detail: `Product` mit Offer, wenn ein numerischer Preis im
  Eintrag steht (echte Preise, z. B. 49/89/139 €).
- Events: `Event` mit Offer.

Datenlage (Stichprobe Vollauszählung DE):

| Feld | Unterkünfte (1.018) | Camping (236) | Gastro (3.400) |
|---|---|---|---|
| plz | 689 | 180 | 1.616 |
| koordinaten | 1.018 | 236 | 3.400 |
| webseite | 541 | 221 | 1.496 |
| ausstattung (nicht leer) | 298 | 60 | – |
| sterne (3–5) | 110 | 0 | – |
| preis_ab (numerisch) | **2** | 0 | – |
| preis (€-Symbole) | – | – | 3.200 (€/€€/€€€) |
| Bewertungen/Reviews | **0** | **0** | **0** |

Fehlend/falsch vorher: PLZ im PostalAddress, Subtypen (Hotel, Campground,
Restaurant …), starRating, amenityFeature, sameAs (Betriebswebsite),
priceRange bei Gastro, Product-Knoten bei Unterkünften.

## Umsetzung in diesem PR

Neuer gemeinsamer Builder `src/lib/schema.js` (mit Tests
`src/lib/schema.test.js`), verwendet von den Detail-Templates
Unterkünfte, Camping und Gastro:

- **Unterkünfte:** `@type` aus `typ` gemappt (hotel → `Hotel`,
  jugendherberge → `Hostel`, sonst `LodgingBusiness`), PostalAddress jetzt
  mit `postalCode`, `geo` als Zahlen, `amenityFeature` aus `ausstattung`,
  `starRating` aus der offiziellen Sterne-Klassifizierung `sterne`
  (kein Gäste-Rating), `sameAs` = belegte Betriebswebsite.
- **Camping:** `@type: Campground` statt generischem LodgingBusiness,
  gleiche Felder wie oben.
- **Gastro:** FoodEstablishment-Subtypen aus `kategorie`
  (restaurant → `Restaurant`, cafe → `CafeOrCoffeeShop`, bar/pub →
  `BarOrPub`, imbiss → `FastFoodRestaurant`, eiscafe → `IceCreamShop`,
  sonst `FoodEstablishment`), `priceRange` aus dem vorhandenen
  €-Symbolfeld `preis` (inkl. Reparatur der Mojibake-Variante „â‚¬"),
  `servesCuisine` wie bisher.
- **Product-Knoten (nur Unterkünfte/Camping):** wird ausschließlich
  erzeugt, wenn der Eintrag einen echten numerischen `preis_ab` trägt
  (aktuell 2 Hotels: 140 € bzw. 95 €). Offer mit `price` + `priceCurrency:
  EUR`, **ohne** `availability` und ohne `priceValidUntil` — die Site hat
  keinen eigenen Checkout und keine Live-Verfügbarkeit; ein
  `InStock`-Wert wäre erfunden.

Bewusst NICHT eingebaut: `aggregateRating`/`review` (es existieren
keinerlei Bewertungsdaten im Bestand), erfundene Preise oder
Verfügbarkeiten, VacationRental-Sonderformat (Google verlangt dafür
zusätzliche Pflichtfelder, die der Bestand nicht hergibt).

## Ehrliche Einordnung

- **Product Snippets:** Für die 2 Unterkünfte mit echtem Preis und für die
  Erlebnisse mit numerischem Preis (Bestand) sind die Voraussetzungen
  jetzt erfüllt. Für die übrigen ~1.016 Unterkünfte ohne Preis im Eintrag
  kann es kein Product Snippet geben — ein Preis lässt sich nicht
  herbeiformulieren.
- **Merchant Listings:** Googles Händler-Einträge setzen ein verkaufbares
  Angebot mit Preis (und für die volle Darstellung Verfügbarkeit,
  Versand/Retouren, Händlerdaten) voraus. tiroltourismus.com ist ein
  Verzeichnis ohne eigenen Verkauf/Checkout; Merchant Listings sind damit
  nur für Einträge mit echtem Preis überhaupt erreichbar und bleiben auch
  dort eingeschränkt (keine Verfügbarkeits-/Versanddaten vorhanden).
  Vollwertig erreichbar wären sie erst mit echten, gepflegten Preisen je
  Eintrag oder einem Buchungs-/Affiliate-Feed mit Preisen.
- **Was noch fehlt:** echte Preise für mehr Einträge (größter Hebel),
  echte Bewertungsdaten (nur falls je eine legitime Quelle entsteht —
  niemals selbst erzeugen), ggf. `checkinTime`/`checkoutTime` und
  `petsAllowed`, falls diese Daten je belegt erhoben werden.

## Verifikation

- `node --test src/lib/schema.test.js`: Builder-Tests (Preis-Parsing,
  priceRange-Normalisierung, Adress-/Geo-/Sterne-Builder, Typ-Mapping,
  „kein Product ohne Preis", „Offer ohne availability").
- Content Gate (CI) wie üblich; keine Daten-Dateien geändert, nur
  Templates + neuer Lib-Builder.
