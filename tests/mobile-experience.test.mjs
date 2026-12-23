import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../overrides.css', import.meta.url), 'utf8');
const js = await readFile(new URL('../script.js', import.meta.url), 'utf8');

test('mobile quick contact exposes SMS and native quote links without disrupting desktop navigation', () => {
  const bar = html.match(/<nav class="mobile-actions"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.match(bar, /href="sms:\+15193338157">Text us/);
  assert.match(bar, /href="#quote-form">Request a quote/);
  assert.match(html, /<form class="quote-form reveal" id="quote-form"/);
  assert.match(html, /aria-controls="site-nav" aria-label="Open menu"/);
  assert.match(html, /class="mobile-nav-extra mobile-nav-quote" href="#quote-form"/);
  assert.match(css, /\.mobile-nav-extra, \.mobile-actions \{ display: none; \}/);
  assert.match(css, /\.mobile-actions a \{[^}]+min-height: 46px/);
  assert.match(css, /body\.nav-open \.mobile-actions \{ display: none; \}/);
  assert.match(css, /safe-area-inset-bottom/);
});

test('mobile quoting provides comfortable controls and reduces overlap and section clutter', () => {
  assert.match(css, /\.quote-form input:not\(\[type=hidden\]\):not\(\[type=checkbox\]\)[^{}]+\{[^}]+font-size: 16px; min-height: 48px/);
  assert.match(css, /\.quote-form button\[type=submit\] \{ width: 100%; min-height: 52px; \}/);
  assert.match(css, /body:has\(\.quote-form :is\(input, select, textarea\):focus\) \.mobile-actions \{ display: none; \}/);
  assert.match(css, /\.site-header\.scrolled \{ backdrop-filter: none;/);
  assert.match(css, /\.site-nav \{[^}]+overflow-y: auto;/);
  assert.match(css, /\.service-card:not\(\.feature\) \{ min-height: 0;/);
  assert.match(css, /\.hero-content \.hero-actions \.button \{ width: 100%;/);
});

test('responsive source selection limits the mobile hero payload; original desktop and project images are retained', async () => {
  assert.match(html, /<source media="\(max-width: 820px\)" srcset="assets\/optimized\/hero-commercial-960\.webp">/);
  assert.match(html, /<source media="\(max-width: 820px\)" srcset="assets\/optimized\/official-logo-mobile-480\.webp">/);
  assert.match(html, /class="hero-logo" src="assets\/optimized\/official-logo-960\.webp"/);
  const bytes = async name => (await readFile(new URL('../assets/optimized/' + name, import.meta.url))).length;
  const mobileLogo = await readFile(new URL('../assets/optimized/official-logo-mobile-480.webp', import.meta.url));
  assert.equal(mobileLogo.subarray(8, 12).toString('ascii'), 'WEBP');
  const mobile = await bytes('hero-commercial-960.webp') + mobileLogo.length;
  const large = await bytes('hero-commercial-1672.webp') + await bytes('official-logo-960.webp');
  assert.ok(mobile < 300000);
  assert.ok(mobile < large * .4);
});

function mockElement(hash = '') {
  const events = new Map(), attrs = new Map(), classes = new Set();
  return {
    events, attrs, hash, inert: false, focused: 0,
    classList: {
      contains: name => classes.has(name),
      toggle(name, force) { const on = force === undefined ? !classes.has(name) : force; on ? classes.add(name) : classes.delete(name); return on; },
      add: name => classes.add(name),
    },
    setAttribute: (key,value) => attrs.set(key,value),
    addEventListener: (name,fn) => events.set(name,fn),
    focus() { this.focused++; },
    fire(name,event = {}) { events.get(name)?.(event); },
  };
}

function loadMenu(startMobile) {
  const toggle = mockElement(), nav = mockElement(), link = mockElement('#quote'), section = mockElement();
  const background = [mockElement(), mockElement(), mockElement(), mockElement()];
  const header = mockElement(), body = mockElement(), year = {};
  nav.querySelector = () => link;
  nav.querySelectorAll = () => [link];
  const media = { matches: startMobile, addEventListener(name, fn) { this.onchange = fn; } };
  const docEvents = new Map();
  const document = {
    body, querySelector(sel) { return {'.nav-toggle':toggle,'.site-nav':nav,'.site-header':header}[sel]; },
    querySelectorAll(sel) { return sel === 'main, footer, .mobile-actions, .site-header .brand' ? background : []; },
    addEventListener(name, fn) { docEvents.set(name, fn); },
    getElementById(id) { return id === 'year' ? year : id === 'quote' ? section : null; },
  };
  vm.runInNewContext(js, { document, matchMedia: () => media, window: {}, addEventListener() {} });
  return { toggle, nav, link, section, background, body, media, docEvents };
}

test('mobile menu opens, isolates background, closes on Escape and releases focus to destination', () => {
  const m = loadMenu(true);
  assert.equal(m.nav.inert, true);
  m.toggle.fire('click');
  assert.equal(m.toggle.attrs.get('aria-expanded'), 'true');
  assert.equal(m.toggle.attrs.get('aria-label'), 'Close menu');
  assert.equal(m.nav.inert, false);
  assert.ok(m.background.every(x => x.inert));
  assert.ok(m.link.focused);
  m.docEvents.get('keydown')({key:'Escape'});
  assert.equal(m.nav.inert, true);
  assert.ok(m.background.every(x => !x.inert));
  assert.ok(m.toggle.focused);
  m.toggle.fire('click');
  m.link.fire('click');
  assert.equal(m.nav.inert, true);
  assert.equal(m.toggle.attrs.get('aria-label'), 'Open menu');
  assert.equal(m.section.attrs.get('tabindex'), '-1');
  assert.ok(m.section.focused);
});

test('rotating past the mobile breakpoint releases the menu and desktop links remain enabled', () => {
  const m = loadMenu(true);
  m.toggle.fire('click');
  m.media.matches = false;
  m.media.onchange();
  assert.equal(m.nav.inert, false);
  assert.ok(m.background.every(x => !x.inert));
  assert.equal(m.body.classList.contains('nav-open'), false);
  m.link.fire('click');
  assert.equal(m.section.focused, 0);
  const desktop = loadMenu(false);
  assert.equal(desktop.nav.inert, false);
});
