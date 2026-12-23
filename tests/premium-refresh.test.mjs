import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import test from 'node:test';

const read = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const html = await read('index.html');
const css = await read('premium.css');

test('premium opening balances both client types and provides direct actions and local proof', () => {
  assert.match(html, /<link rel="stylesheet" href="premium\.css\?v=20261223-premium-stable">/);
  assert.match(html, /Residential &amp; Commercial Grounds Maintenance and Services/);
  const hero = html.match(/<section class="hero"[\s\S]*?<\/section>/)[0];
  assert.match(hero, /homes, apartments, condominiums and businesses/);
  assert.match(hero, /href="#quote-form">Request a free quote/);
  assert.match(hero, /href="#gallery">See our work/);
  assert.match(hero, /assets\/projects\/lawn-restore-after\.webp/);
  assert.ok(html.indexOf('class="proof-strip"') < html.indexOf('id="commercial"'));
});

test('full food drive image is displayed without cropping on desktop and mobile', () => {
  assert.match(html, /src="assets\/community\/dustys-food-drive\.webp" width="709" height="709"[^>]+alt="Dustin and Kelsey/);
  const imageRules = [...css.matchAll(/\.community-photo img\s*\{([^}]+)\}/g)];
  assert.equal(imageRules.length, 2);
  for (const [, rule] of imageRules) {
    assert.match(rule, /width: 100%/);
    assert.match(rule, /height: auto/);
    assert.match(rule, /object-fit: contain/);
    assert.match(rule, /aspect-ratio: 1 \/ 1/);
  }
});

test('responsive project pairs and native FAQ are available without additional scripts', () => {
  const mobile = css.slice(css.indexOf('@media (max-width: 820px)'));
  assert.match(mobile, /\.premium-hero-grid\s*\{\s*grid-template-columns: minmax\(0,1fr\)/);
  assert.match(mobile, /\.project-pair\s*\{\s*grid-template-columns: repeat\(2,minmax\(0,1fr\)\)/);
  const faq = html.match(/<section class="faq section"[\s\S]*?<\/section>/)[0];
  assert.equal((faq.match(/<details>/g) || []).length, 5);
  assert.equal((faq.match(/<summary>/g) || []).length, 5);
});

test('quote form markup is identical to the verified pre-refresh form', () => {
  const form = html.match(/<form class="quote-form[\s\S]*?<\/form>/)[0];
  assert.equal(createHash('sha256').update(form).digest('hex'), '478f1cc32f68b83ebd8441c6b554b72566425ae3a06fe138c4b97794359dff2a');
});
