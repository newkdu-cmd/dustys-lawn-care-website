import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const script = await readFile(new URL('../quote-mobile.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../overrides.css', import.meta.url), 'utf8');

function harness({ mobile = true, fieldTop = 400, fieldHeight = 48 } = {}) {
  const classes = new Set(), pending = new Map(), scrolls = [];
  let nextTimer = 0, top = fieldTop;
  const eventTarget = initial => {
    const listeners = new Map();
    return {
      ...initial,
      addEventListener(name, fn) { listeners.set(name, fn); },
      emit(name, event = {}) { listeners.get(name)?.(event); }
    };
  };
  const field = {
    matches(selector) { return selector.includes('input:not'); },
    getBoundingClientRect: () => ({ top, bottom: top + fieldHeight }),
    closest: () => ({ getBoundingClientRect: () => ({ top: top - 22 }) }),
  };
  const form = eventTarget({ contains: element => element === field });
  const doc = eventTarget({
    activeElement: null,
    documentElement: {
      classList: {
        toggle(name, state) { if (state) classes.add(name); else classes.delete(name); },
        contains: name => classes.has(name),
      },
    },
    querySelector: () => form,
  });
  const viewport = eventTarget({ height: 730, offsetTop: 0 });
  const win = eventTarget({
    visualViewport: viewport,
    innerHeight: 730,
    scrollBy(opts) { scrolls.push(opts); top -= opts.top; },
  });
  const media = eventTarget({ matches: mobile });
  vm.runInNewContext(script, {
    window: win, document: doc,
    matchMedia: () => media,
    setTimeout(fn) { const id = ++nextTimer; pending.set(id,fn); return id; },
    clearTimeout(id) { pending.delete(id); }
  });
  return {
    classes, doc, field, form, viewport, win, scrolls, media,
    focus() { doc.activeElement = field; form.emit('focusin',{target:field}); },
    blur() { doc.activeElement = null; form.emit('focusout',{target:field}); },
    resize(height, offsetTop=0) { viewport.height = height; viewport.offsetTop=offsetTop; viewport.emit('resize'); },
    flush() {
      for (const [id, fn] of [...pending]) {
        if (!pending.has(id)) continue;
        pending.delete(id); fn();
      }
    },
  };
}

test('the mobile form loads keyboard assistance and has visible focus states and touch targets', () => {
  assert.match(html, /<script src="quote-mobile\.js\?v=20261223-touch-focus"><\/script>/);
  assert.match(css, /html\.quote-editing \.site-header, html\.quote-editing \.mobile-actions \{ visibility: hidden; pointer-events: none; \}/);
  assert.match(css, /html\.quote-editing \{ scroll-behavior: auto/);
  assert.match(css, /\.quote-form :is\(input, select, textarea\):focus \{[^}]+outline: 2px solid var\(--green\)/);
  assert.match(css, /\.footer-column a \{[^}]+min-height: 44px/);
});

test('keyboard opening scrolls a covered field above the visible bottom, including a panned visual viewport', () => {
  const h = harness({ fieldTop: 452 });
  h.focus();
  assert.ok(h.classes.has('quote-editing'));
  h.flush();
  assert.equal(h.scrolls.length, 0);
  h.resize(320, 36);
  h.flush();
  assert.ok(h.scrolls.length >= 1);
  const rect = h.field.getBoundingClientRect();
  assert.ok(rect.bottom <= 36 + 320 - 42);
  assert.ok(rect.top - 22 >= 36 + 12);
  assert.ok(h.scrolls.every(s => s.behavior === 'auto'));
});

test('a field already visible is not unnecessarily scrolled', () => {
  const h = harness({ fieldTop: 110 });
  h.focus();
  h.resize(320);
  h.flush();
  assert.equal(h.scrolls.length, 0);
});

test('an intentional swipe cancels automatic repositioning', () => {
  const h = harness();
  h.focus();
  h.resize(320);
  h.doc.emit('touchmove');
  h.flush();
  assert.equal(h.scrolls.length, 0);
});

test('blur restores the header and keyboard closing can restore it even before blur', () => {
  const h = harness();
  h.focus();
  h.resize(320);
  h.flush();
  assert.ok(h.classes.has('quote-editing'));
  h.resize(730);
  h.flush();
  assert.equal(h.classes.has('quote-editing'), false);
  h.focus();
  h.blur();
  h.flush();
  assert.equal(h.classes.has('quote-editing'), false);
});

test('desktop form fields are not scrolled or covered by mobile editing styles', () => {
  const h = harness({mobile:false});
  h.focus();
  h.resize(320);
  h.flush();
  assert.equal(h.scrolls.length,0);
  assert.equal(h.classes.has('quote-editing'),false);
});

test('tall textarea focuses its start when it cannot fit entirely above the keyboard', () => {
  const h = harness({fieldTop:400, fieldHeight:300});
  h.focus();
  h.resize(244);
  h.flush();
  const rect = h.field.getBoundingClientRect();
  assert.ok(rect.top >= 12 && rect.top <= 45);
});
