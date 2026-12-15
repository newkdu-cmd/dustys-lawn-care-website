import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const partners = index.match(/<section class="partners[\s\S]*?<\/section>/)?.[0] ?? '';

test('homepage includes the Local Business Partners section above the footer', () => {
  assert.match(partners, /Local business partners/i);
  assert.ok(index.indexOf('class="partners section"') < index.indexOf('<footer>'));
});

test('Platinum Properties partner details and safe external link are present', () => {
  assert.match(partners, /The Platinum Properties Team/);
  assert.match(partners, /Buying, selling or investing in real estate\?/);
  assert.match(partners, /href="https:\/\/www\.theplatinumpropertiesteam\.com\/"/);
  assert.match(partners, /target="_blank"/);
  assert.match(partners, /rel="noopener noreferrer"/);
});

test('partner cards use a reusable grid and do not include an unlicensed logo asset', () => {
  assert.match(partners, /class="partners-grid"/);
  assert.match(partners, /class="partner-card reveal"/);
  assert.doesNotMatch(partners, /<img\b/i);
});
