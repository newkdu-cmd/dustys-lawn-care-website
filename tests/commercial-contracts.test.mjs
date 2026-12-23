import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const plans = html.match(/<section class="contract-plans[\s\S]*?<\/section>/)?.[0] ?? '';
test('commercial-first homepage and contract scope are clear', () => {
  assert.match(html, /<h1 id="hero-title"><span>Commercial grounds\.<\/span>/);
  assert.ok(html.indexOf('id="commercial"') < html.indexOf('id="services"'));
  for (const name of ['Growing season', 'Winter maintenance', 'Year-round care']) assert.match(plans, new RegExp(name));
  assert.match(plans, /monthly or seasonal pricing agreed in advance/i);
  assert.match(plans, /Salting where included in the agreement/);
  assert.match(plans, /href="#quote"/);
});
test('local search metadata matches advertised services', () => {
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
  assert.equal(schema.name, "Dusty's Lawn Care & Services");
  assert.ok(schema.areaServed.some(area => area.name === 'Sarnia'));
  assert.ok(schema.hasOfferCatalog.itemListElement.some(offer => offer.itemOffered.name === 'Snow removal and salting'));
  assert.match(html, /<title>Commercial Grounds Maintenance &amp; Snow Removal Sarnia/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.dustyslawncare\.ca\/"/);
});
test('gallery uses the actual project photos, distinct stage captions, and real before-and-after comparisons', async () => {
  const gallery = html.match(/<section class="gallery[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(gallery, /actual commercial garden bed restoration, lawn restoration and seasonal cleanup projects/);
  assert.match(gallery, /id="garden-title">Commercial garden bed restoration/);
  assert.ok(gallery.indexOf('id="garden-title"') < gallery.indexOf('id="restoration-title"'));
  assert.match(gallery, /different beds around the commercial property/);
  assert.match(gallery, /id="restoration-title">Lawn restoration/);
  assert.match(gallery, /id="cleanup-title">Fall leaf cleanup/);
  assert.equal((gallery.match(/class="project-pair"/g) ?? []).length, 3);
  assert.equal((gallery.match(/<strong>Before<\/strong>/g) ?? []).length, 3);
  assert.equal((gallery.match(/<strong>After<\/strong>/g) ?? []).length, 3);
  assert.equal((gallery.match(/<details class="project-details">/g) ?? []).length, 3);
  assert.doesNotMatch(gallery, /assets\/optimized\/|Representative image/);
  const images = [...html.matchAll(/src="(assets\/projects\/[^"]+\.webp)"/g)];
  assert.equal(images.length, 19);
  for (const [, path] of images) {
    const image = await readFile(new URL('../' + path, import.meta.url));
    assert.equal(image.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(image.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(image.length < 400000);
  }
  assert.match(html, /src="assets\/projects\/garden-bed-commercial-feature\.webp"/);
  for (const path of ['hero-lawn-1920.webp']) {
    assert.match(html, new RegExp('src="assets/optimized/' + path.replace('.', '\\.') + '"[^>]*alt="Representative image'));
  }
});

test('aeration and dethatching are advertised and selectable for quotes', () => {
  assert.match(html, /<h3>Aeration, dethatching &amp; overseeding<\/h3>/);
  assert.match(plans, /Aeration, dethatching and overseeding options/);
  const service = html.match(/<select name="service"[\s\S]*?<\/select>/)?.[0] ?? '';
  assert.match(service, /<option>Aeration &amp; overseeding<\/option>/);
  assert.match(service, /<option>Dethatching<\/option>/);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
  assert.ok(schema.hasOfferCatalog.itemListElement.some(offer => offer.itemOffered.name === 'Dethatching'));
});
