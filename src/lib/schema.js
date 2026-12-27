// schema.org JSON-LD builder for detail pages (lodging, camping, gastro).
//
// Honesty rule: only fields that are actually present in the entry are
// emitted. No invented prices, no aggregateRating/review (the data set
// contains no review data at all) and no availability claims — an Offer
// is only built when a real numeric price exists in the entry, and it
// deliberately carries no `availability`, because the site has no live
// stock/booking data.

export function parsePrice(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).replace(',', '.').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Gastro entries store a price range as € symbols ("€", "€€", "€€€");
// some rows contain the UTF-8 mojibake form "â‚¬". Anything else is dropped.
export function normalizePriceRange(value) {
  if (!value) return undefined;
  const fixed = String(value).replace(/â‚¬/g, '€').trim();
  return /^€{1,4}$/.test(fixed) ? fixed : undefined;
}

export function buildPostalAddress(entry) {
  const address = {
    '@type': 'PostalAddress',
    ...(entry.adresse ? { streetAddress: entry.adresse } : {}),
    ...(entry.ort ? { addressLocality: entry.ort } : {}),
    ...(entry.plz ? { postalCode: String(entry.plz) } : {}),
    addressCountry: 'AT',
  };
  return (entry.adresse || entry.ort || entry.plz) ? address : undefined;
}

export function buildGeo(entry) {
  const lat = Number.parseFloat(entry?.koordinaten?.lat);
  const lng = Number.parseFloat(entry?.koordinaten?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  return { '@type': 'GeoCoordinates', latitude: lat, longitude: lng };
}

export function buildAmenityFeatures(entry) {
  const items = Array.isArray(entry?.ausstattung) ? entry.ausstattung.filter(Boolean) : [];
  if (items.length === 0) return undefined;
  return items.map((name) => ({ '@type': 'LocationFeatureSpecification', name: String(name) }));
}

// Official star classification of the business (entry.sterne), NOT a
// guest rating — emitted as starRating, never as aggregateRating.
export function buildStarRating(entry) {
  const stars = Number(entry?.sterne);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return undefined;
  return { '@type': 'Rating', ratingValue: stars };
}

const LODGING_TYPE_MAP = {
  hotel: 'Hotel',
  jugendherberge: 'Hostel',
};
export function lodgingType(entry) {
  return LODGING_TYPE_MAP[entry?.typ] || 'LodgingBusiness';
}

const GASTRO_TYPE_MAP = {
  restaurant: 'Restaurant',
  cafe: 'CafeOrCoffeeShop',
  bar: 'BarOrPub',
  pub: 'BarOrPub',
  imbiss: 'FastFoodRestaurant',
  pizzeria: 'Restaurant',
  eiscafe: 'IceCreamShop',
  eissalon: 'IceCreamShop',
};
export function gastroType(entry) {
  return GASTRO_TYPE_MAP[entry?.kategorie] || 'FoodEstablishment';
}

function absoluteImage(entry, siteURL) {
  if (!entry?.hero_bild) return undefined;
  return entry.hero_bild.startsWith('http') ? entry.hero_bild : `${siteURL}${entry.hero_bild}`;
}

// Business node (LodgingBusiness subtype / Campground / FoodEstablishment).
// `priceRangeValue` is passed pre-normalized by the caller when the entry
// carries a symbolic price range (gastro "€€"); lodging prices are numeric
// and are exposed via buildProductLD instead.
export function buildBusinessLD({ entry, type, url, siteURL, priceRangeValue }) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': type,
    name: entry.name,
    description: (entry.kurzbeschreibung || entry.beschreibung || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 300) || undefined,
    url,
    ...(entry.telefon ? { telephone: entry.telefon } : {}),
    ...(entry.email ? { email: entry.email } : {}),
    ...(absoluteImage(entry, siteURL) ? { image: absoluteImage(entry, siteURL) } : {}),
    ...(entry.webseite && /^https?:\/\//.test(entry.webseite) ? { sameAs: entry.webseite } : {}),
    ...(priceRangeValue ? { priceRange: priceRangeValue } : {}),
  };
  const address = buildPostalAddress(entry);
  if (address) ld.address = address;
  const geo = buildGeo(entry);
  if (geo) ld.geo = geo;
  const amenityFeature = buildAmenityFeatures(entry);
  if (amenityFeature) ld.amenityFeature = amenityFeature;
  const starRating = buildStarRating(entry);
  if (starRating) ld.starRating = starRating;
  if (entry.kategorie && (type === 'FoodEstablishment' || GASTRO_TYPE_MAP[entry.kategorie])) {
    ld.servesCuisine = entry.kategorie;
  }
  return ld;
}

// Product node for Google's product snippets. Only built when the entry
// carries a real numeric "price from" (preis_ab, EUR). The Offer has no
// availability and no priceValidUntil: the site is a directory without
// its own checkout or live inventory, so claiming stock would be fake.
export function buildProductLD({ entry, url, siteURL }) {
  const price = parsePrice(entry?.preis_ab);
  if (!price) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: entry.name,
    description: (entry.kurzbeschreibung || '').substring(0, 300) || undefined,
    url,
    ...(absoluteImage(entry, siteURL) ? { image: absoluteImage(entry, siteURL) } : {}),
    ...(entry.typ ? { category: entry.typ } : {}),
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'EUR',
      price: price.toFixed(2),
    },
  };
}
