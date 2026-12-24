import assert from 'node:assert/strict';
import test from 'node:test';
import { hasNewHttpsSource } from './check-content-gate.mjs';

// Gate-Ausnahme 2026-12-24: Koordinaten-Korrektur nur mit neuer https-Quelle.
test('neue https-Quelle erlaubt die Koordinaten-Ausnahme', () => {
  assert.equal(
    hasNewHttpsSource(
      { sources: ['https://example.com/alt'] },
      { sources: ['https://example.com/alt', 'https://betreiber.example/impressum/'] }
    ),
    true
  );
});

test('ohne neue Quelle bleibt koordinaten blockiert', () => {
  assert.equal(
    hasNewHttpsSource(
      { sources: ['https://example.com/alt'] },
      { sources: ['https://example.com/alt'] }
    ),
    false
  );
  assert.equal(hasNewHttpsSource({ sources: [] }, { sources: ['http://example.com/neu'] }), false);
  assert.equal(hasNewHttpsSource({}, {}), false);
});
