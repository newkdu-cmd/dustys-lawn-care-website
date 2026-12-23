import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../overrides.css', import.meta.url), 'utf8');
const pdf = readFileSync(new URL('../assets/downloads/dustys-commercial-grounds-maintenance-2027.pdf', import.meta.url));

test('commercial section retains the primary quote and adds a downloadable brochure', () => {
  const section = html.match(/<section class="commercial section" id="commercial">[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /class="button button-dark" href="#quote-form">Request a commercial quote<\/a>/);
  assert.match(section, /class="button brochure-download" href="assets\/downloads\/dustys-commercial-grounds-maintenance-2027\.pdf" download="Dustys_Commercial_Grounds_Maintenance_2027\.pdf">Download commercial brochure \(PDF\)<\/a>/);
  assert.ok(section.indexOf('Request a commercial quote') < section.indexOf('Download commercial brochure'));
  assert.match(css, /\.commercial-actions\s*\{/);
  assert.match(css, /\.commercial-actions \.brochure-download\s*\{/);
});

test('brochure is a nonempty PDF, small enough for convenient downloads', () => {
  assert.equal(pdf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdf.length > 10000 && pdf.length < 3000000);
});

