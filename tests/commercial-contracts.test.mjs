import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const plans = html.match(/<section class="contract-plans[\s\S]*?<\/section>/)?.[0] ?? '';
test('homepage serves both residential and commercial clients with clear contract scope', () => {
  assert.match(html, /class="eyebrow hero-service-line">Residential &amp; Commercial Grounds Maintenance and Services<\/p>/);
  assert.ok(html.indexOf('id="commercial"') < html.indexOf('id="services"'));
  for (const name of ['Growing season', 'Winter maintenance', 'Year-round care']) assert.match(plans, new RegExp(name));
  assert.match(plans, /monthly or seasonal pricing agreed in advance/i);
  assert.match(plans, /Salting where included in the agreement/);
  assert.match(plans, /href="#quote-form"/);
});
test('local search metadata matches advertised services', () => {
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
  assert.equal(schema.name, "Dusty's Lawn Care & Services");
  assert.ok(schema.areaServed.some(area => area.name === 'Sarnia'));
  assert.ok(schema.hasOfferCatalog.itemListElement.some(offer => offer.itemOffered.name === 'Snow removal and salting'));
  assert.match(html, /<title>Residential &amp; Commercial Lawn Care, Grounds Maintenance &amp; Snow Removal Sarnia/);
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
  const images = [...new Set([...html.matchAll(/src="(assets\/projects\/[^"]+\.webp)"/g)].map(match => match[1]))];
  assert.equal(images.length, 19);
  for (const path of images) {
    const image = await readFile(new URL('../' + path, import.meta.url));
    assert.equal(image.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(image.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(image.length < 400000);
  }
  assert.match(html, /src="assets\/projects\/garden-bed-commercial-feature\.webp"/);
  assert.match(html, /src="assets\/projects\/lawn-restore-after\.webp"[^>]*alt="Actual Dusty’s lawn restoration project/);
  assert.match(html, /class="hero-image-credit" href="#restoration-title">Actual Dusty’s project · Lawn restoration/);
  assert.match(html, /property="og:image" content="https:\/\/www\.dustyslawncare\.ca\/assets\/projects\/lawn-restore-after\.webp"/);
  for (const path of ['hero-commercial-960.webp', 'hero-commercial-1672.webp']) {
    const image = await readFile(new URL('../assets/optimized/' + path, import.meta.url));
    assert.equal(image.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(image.length < 450000);
  }
  assert.match(html, /class="image-badge" href="#garden-title"><strong>Actual project<\/strong>/);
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

test('community section includes real food drive photo and accurately named Nextdoor award', async () => {
  const community = html.match(/<section class="community[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(community, /The Inn of the Good Shepherd in Sarnia/);
  assert.match(community, /Nextdoor Fave Award Winner/);
  assert.match(community, /2026 · Community recognition/);
  assert.match(community, /Lawn Service category/);
  assert.doesNotMatch(community, /#1|number one|first place/i);
  assert.match(html, /href="#community">2026 Nextdoor Fave Award/);
  assert.match(community, /src="assets\/community\/dustys-food-drive.webp"/);
  const photo = await readFile(new URL('../assets/community/dustys-food-drive.webp', import.meta.url));
  assert.equal(photo.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(photo.length < 200000);
});

