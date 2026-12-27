import test from 'node:test';
import assert from 'node:assert/strict';
import { autoLinkContent, stripDescriptionSectionMarkers } from './content.js';
import { isHiddenSlug, duplicateCanonical } from './hidden.js';

test('removes a standalone description marker before plain text', () => {
  assert.equal(
    stripDescriptionSectionMarkers('=== beschreibung ===\nA family-run hotel in Tirol.'),
    'A family-run hotel in Tirol.',
  );
});

test('removes a description marker between HTML blocks without changing the copy', () => {
  assert.equal(
    stripDescriptionSectionMarkers('<p>Overview</p><br><br>=== beschreibung ===<br><p>Details</p>'),
    '<p>Overview</p><br><br><br><p>Details</p>',
  );
});

test('removes a description marker wrapped in its own paragraph', () => {
  assert.equal(
    stripDescriptionSectionMarkers('<p>=== beschreibung ===</p><p>Details</p>'),
    '<p>Details</p>',
  );
});

test('preserves inline prose that mentions the marker text', () => {
  assert.equal(
    stripDescriptionSectionMarkers('The literal === beschreibung === marker is discussed here.'),
    'The literal === beschreibung === marker is discussed here.',
  );
});

test('cleans field markers before the detail-page link renderer runs', () => {
  assert.equal(
    autoLinkContent('=== beschreibung ===<br><p>Breakfast included.</p>', {}, 'en', 5, 'unterkuenfte', 'basic-hotel'),
    '<p>Breakfast included.</p>',
  );
});

test('duplicate sight slugs are hidden and map to their canonical slug', () => {
  assert.equal(
    duplicateCanonical('sehenswuerdigkeiten', 'area-47-oetztal-action-park'),
    'area-47',
  );
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'area-47-oetztal-action-park'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'alpenzoo-innsbruck-tirol-tiere'), true);
});

test('canonical sight slugs stay visible', () => {
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'area-47'), null);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'area-47'), false);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'alpenzoo-innsbruck'), false);
});

test('non-Tyrol hidden list still applies', () => {
  assert.equal(isHiddenSlug('unterkuenfte', 'bilgeri-camping'), true);
  assert.equal(duplicateCanonical('unterkuenfte', 'bilgeri-camping'), null);
});

test('batch 2 duplicate sight slugs are hidden and map to canonical', () => {
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'aqua-dome-therme-laengenfeld'), 'aqua-dome');
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'schloss-landeck-museum'), 'burg-landeck');
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'ellmis-zauberwelt-hartkaiser-ellmau'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'aqua-dome'), false);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'burg-landeck'), false);
});

test('all-duplicates batch: sight and lodging duplicates map to canonical', () => {
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'triassic-park-waidring-steinplatte'), 'triassic-park-steinplatte');
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'highline179-haengebruecke-reutte-ehrenberg'), 'highline179-haengebruecke-reutte');
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'hall-in-tirol-altstadt'), 'altstadt-hall-in-tirol');
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'kundler-klamm-kundl'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'kundler-klamm'), false);
  assert.equal(duplicateCanonical('unterkuenfte', 'sagerhof'), 'saegerhof');
  assert.equal(isHiddenSlug('unterkuenfte', 'waldcafe-2'), true);
  assert.equal(isHiddenSlug('unterkuenfte', 'waldcafe'), false);
});

test('cleanup 2026-12-24 hidden slugs apply, canonical neighbours stay visible', () => {
  assert.equal(isHiddenSlug('unterkuenfte', 'dorf-stub-n'), true);
  assert.equal(isHiddenSlug('gastro', 'dorf-stub-n'), true);
  assert.equal(isHiddenSlug('unterkuenfte', 'singer-waltraud'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'krimmler-wasserfaelle'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'grossglockner-hochalpenstrasse'), true);
  assert.equal(isHiddenSlug('unterkuenfte', 'campingplatz-hiasenhof'), true);
  assert.equal(isHiddenSlug('camping', 'campingplatz-hiasenhof'), false);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'feuerwerk-fuegen'), false);
  assert.equal(isHiddenSlug('orte', 'hopfgarten'), false);
});

test('freigabe 2026-12-26 hidden slugs apply, flipped canonicals stay visible', () => {
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'alpinarium'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'alpinolino'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'silvretta-bielerhoehe'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'zugspitze'), true);
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'silvretta-hochalpenstrasse'), false);
  assert.equal(isHiddenSlug('unterkuenfte', 'hotel-fleck'), true);
  assert.equal(isHiddenSlug('unterkuenfte', 'kitzbuheler-horn'), true);
  assert.equal(isHiddenSlug('unterkuenfte', 'bellevue-2'), true);
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'wolfsklamm'), 'wolfsklamm-st-georgenberg-stans-tirol');
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'wolfsklamm-stans'), 'wolfsklamm-st-georgenberg-stans-tirol');
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'wolfsklamm-st-georgenberg-stans-tirol'), false);
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'planetarium-schwaz'), 'planetarium-schwaz-silberregion');
  assert.equal(isHiddenSlug('sehenswuerdigkeiten', 'planetarium-schwaz-silberregion'), false);
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'glungezerbahn-tulfes'), 'glungezer');
  assert.equal(duplicateCanonical('sehenswuerdigkeiten', 'heiterwangsee'), 'heiterwanger-see-plansee');
});
