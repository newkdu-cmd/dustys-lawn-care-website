import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../overrides.css', import.meta.url), 'utf8');

test('homepage guides prospects from commercial services to plans, results, people and a quote', () => {
  const ids = ['commercial','services','contracts','gallery','about','community','quote'];
  let offset = 0;
  for (const id of ids) {
    const next = html.indexOf('id="' + id + '"');
    assert.ok(next > offset, id + ' appears in the intended order');
    offset = next;
  }
  assert.ok(html.indexOf('class="commercial-copy reveal"') < html.indexOf('class="commercial-image reveal"'));
  assert.ok(html.indexOf('class="process section"') < html.indexOf('id="quote"'));
});

test('all quote actions land on the actual named form, and contact lands on contact details', () => {
  const quoteLinks = [...html.matchAll(/<a\b[^>]*href="#quote-form"[^>]*>/g)];
  assert.ok(quoteLinks.length >= 7);
  assert.doesNotMatch(html, /href="#quote"/);
  assert.match(html, /id="quote-form" aria-labelledby="quote-form-title"/);
  assert.match(html, /id="quote-form-title">Request a free quote/);
  assert.match(html, /class="direct-contact" id="contact"/);
});

test('all in-page navigation targets exist once and home links point to a non-fixed top anchor', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
  assert.equal(ids.length,new Set(ids).size);
  for (const [,id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id),'Missing anchor: '+id);
  assert.match(html, /<body id="top">/);
  assert.doesNotMatch(html, /<header[^>]*id="top"/);
  assert.match(html, /class="back-top" href="#top"/);
});

test('final flow rules keep sections visible without animations and use readable compact typography', () => {
  assert.match(css, /html \{ scroll-behavior: auto; \}/);
  assert.match(css, /\.reveal \{ opacity: 1; transform: none; transition: none; \}/);
  assert.match(css, /\.section h2 \{[^}]*text-transform: none/);
  assert.match(css, /\.commercial-image \{[^}]*aspect-ratio: 4\/5/);
  assert.match(css, /\.commercial-copy, \.commercial-image \{ grid-column: auto; grid-row: auto; \}/);
  assert.match(css, /\.service-card:not\(\.feature\) \{ min-height: 0; padding: 19px 18px; \}/);
});

test('the latest copy retains all services, the actual portfolio and the established contact requirements', () => {
  for (const label of ['Mowing, trimming &amp; edging','Garden &amp; landscape beds','Spring &amp; fall cleanups','Aeration, dethatching &amp; overseeding','Hedge &amp; ornamental trimming','Leaf &amp; yard debris removal','Seasonal grounds maintenance','Snow removal &amp; salting']) assert.ok(html.includes(label));
  assert.match(html, /Enter a phone number or email address \(or both\)\./);
  assert.match(html, /Nextdoor Fave Award Winner/);
  assert.match(html, /The Inn of the Good Shepherd in Sarnia/);
  assert.match(html, /The Platinum Properties Team/);
});

test('all 19 portfolio images remain original references, all page images include alternate text and dimensions', () => {
  const images = [...html.matchAll(/<img\b[^>]*>/g)].map(x=>x[0]);
  assert.ok(images.length > 20);
  assert.equal(new Set(images.filter(x=>x.includes('assets/projects/')).map(x => x.match(/src="([^"]+)"/)[1])).size, 19);
  for (const image of images) {
    assert.match(image,/\balt="[^"]+"/);
    assert.match(image,/\bwidth="\d+"/);
    assert.match(image,/\bheight="\d+"/);
  }
});
