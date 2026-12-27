import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePrice,
  normalizePriceRange,
  buildPostalAddress,
  buildGeo,
  buildStarRating,
  lodgingType,
  gastroType,
  buildBusinessLD,
  buildProductLD,
} from './schema.js';

const SITE = 'https://tiroltourismus.com';
const URL_DE = 'https://tiroltourismus.com/unterkuenfte/test-hotel/';

test('parsePrice accepts real numeric prices only', () => {
  assert.equal(parsePrice(140), 140);
  assert.equal(parsePrice('95'), 95);
  assert.equal(parsePrice('89,50'), 89.5);
  assert.equal(parsePrice(null), null);
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('auf Anfrage'), null);
  assert.equal(parsePrice(0), null);
  assert.equal(parsePrice(-5), null);
});

test('normalizePriceRange keeps € symbols and repairs mojibake', () => {
  assert.equal(normalizePriceRange('€€'), '€€');
  assert.equal(normalizePriceRange('â‚¬â‚¬'), '€€');
  assert.equal(normalizePriceRange('€€€€€'), undefined);
  assert.equal(normalizePriceRange('teuer'), undefined);
  assert.equal(normalizePriceRange(null), undefined);
});

test('buildPostalAddress includes postalCode and omits empty parts', () => {
  const a = buildPostalAddress({ adresse: 'Hornweg 5', ort: 'St. Johann in Tirol', plz: '6380' });
  assert.deepEqual(a, {
    '@type': 'PostalAddress',
    streetAddress: 'Hornweg 5',
    addressLocality: 'St. Johann in Tirol',
    postalCode: '6380',
    addressCountry: 'AT',
  });
  assert.equal(buildPostalAddress({}), undefined);
});

test('buildGeo parses string coordinates and rejects junk', () => {
  assert.deepEqual(buildGeo({ koordinaten: { lat: '47.5', lng: '12.4' } }), {
    '@type': 'GeoCoordinates', latitude: 47.5, longitude: 12.4,
  });
  assert.equal(buildGeo({ koordinaten: { lat: 'x', lng: 'y' } }), undefined);
  assert.equal(buildGeo({}), undefined);
});

test('buildStarRating only for integer classifications 1-5', () => {
  assert.deepEqual(buildStarRating({ sterne: 4 }), { '@type': 'Rating', ratingValue: 4 });
  assert.equal(buildStarRating({ sterne: null }), undefined);
  assert.equal(buildStarRating({ sterne: 7 }), undefined);
});

test('type mapping uses specific subtypes where the data supports them', () => {
  assert.equal(lodgingType({ typ: 'hotel' }), 'Hotel');
  assert.equal(lodgingType({ typ: 'gasthof' }), 'LodgingBusiness');
  assert.equal(lodgingType({}), 'LodgingBusiness');
  assert.equal(gastroType({ kategorie: 'cafe' }), 'CafeOrCoffeeShop');
  assert.equal(gastroType({ kategorie: 'restaurant' }), 'Restaurant');
  assert.equal(gastroType({ kategorie: 'almwirtschaft' }), 'FoodEstablishment');
});

test('buildBusinessLD emits only evidenced fields and never a rating aggregate', () => {
  const ld = buildBusinessLD({
    entry: {
      name: 'Aktivhotel Crystal', typ: 'hotel', sterne: 4,
      adresse: 'Hornweg 5', ort: 'St. Johann in Tirol', plz: '6380',
      telefon: '+43535262630', webseite: 'https://www.hotel-crystal.at/',
      koordinaten: { lat: '47.5184273', lng: '12.4244138' },
      ausstattung: ['pool', 'sauna'], kurzbeschreibung: 'Wellnesshotel.',
    },
    type: 'Hotel', url: URL_DE, siteURL: SITE,
  });
  assert.equal(ld['@type'], 'Hotel');
  assert.equal(ld.address.postalCode, '6380');
  assert.equal(ld.sameAs, 'https://www.hotel-crystal.at/');
  assert.deepEqual(ld.starRating, { '@type': 'Rating', ratingValue: 4 });
  assert.equal(ld.amenityFeature.length, 2);
  assert.equal(ld.aggregateRating, undefined);
  assert.equal(ld.review, undefined);
  assert.equal(ld.priceRange, undefined);
  JSON.stringify(ld);
});

test('buildBusinessLD adds gastro priceRange only when passed normalized', () => {
  const ld = buildBusinessLD({
    entry: { name: 'Gasthof Test', kategorie: 'restaurant', preis: '€€' },
    type: 'Restaurant', url: URL_DE, siteURL: SITE,
    priceRangeValue: normalizePriceRange('€€'),
  });
  assert.equal(ld.priceRange, '€€');
  assert.equal(ld.servesCuisine, 'restaurant');
});

test('buildProductLD is null without a real price (no fake offers)', () => {
  assert.equal(buildProductLD({ entry: { name: 'X', preis_ab: null }, url: URL_DE, siteURL: SITE }), null);
  assert.equal(buildProductLD({ entry: { name: 'X' }, url: URL_DE, siteURL: SITE }), null);
});

test('buildProductLD builds an honest Offer without availability', () => {
  const ld = buildProductLD({
    entry: { name: 'Activehotel Bergkönig', typ: 'hotel', preis_ab: 140 },
    url: URL_DE, siteURL: SITE,
  });
  assert.equal(ld['@type'], 'Product');
  assert.deepEqual(ld.offers, {
    '@type': 'Offer', url: URL_DE, priceCurrency: 'EUR', price: '140.00',
  });
  assert.equal(ld.offers.availability, undefined);
  assert.equal(ld.aggregateRating, undefined);
  JSON.stringify(ld);
});
