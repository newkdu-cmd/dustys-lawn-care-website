import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const script = await readFile(new URL('../quote-mobile.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../overrides.css', import.meta.url), 'utf8');

function harness({ mobile = true, fieldTop = 400, fieldHeight = 48, hasViewport = true, select = false } = {}) {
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
    matches(selector) { return selector.includes('input:not') || (select && selector === 'select'); },
    getBoundingClientRect: () => ({ top, bottom: top + fieldHeight }),
    closest: () => ({ getBoundingClientRect: () => ({ top: top - 22 }) }),
  };
  const form = eventTarget({ contains: element => element === field });
  const doc = eventTarget({
    activeElement: null,
    documentElement: {
      classList: {
        add(name) { classes.add(name); },
        toggle(name, state) { if (state) classes.add(name); else classes.delete(name); },
        contains: name => classes.has(name),
      },
    },
    querySelector: () => form,
  });
  const viewport = eventTarget({ height: 730, offsetTop: 0 });
  const win = eventTarget({
    visualViewport: hasViewport ? viewport : undefined,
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
    moveField(topPosition) { top = topPosition; },
    click() { form.emit('click', {target:field}); },
    swipe(distance) { doc.emit('touchstart', {touches:[{clientX:20,clientY:200}]}); doc.emit('touchmove', {touches:[{clientX:20,clientY:200-distance}]}); doc.emit('touchend'); },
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
  assert.match(html, /<script src="quote-mobile\.js\?v=20261223-keyboard-v2"><\/script>/);
  assert.match(css, /html\.quote-editing \.site-header, html\.quote-editing \.mobile-actions \{ visibility: hidden; pointer-events: none; \}/);
  assert.match(css, /html\.quote-editing \{ scroll-behavior: auto/);
  assert.match(css, /\.quote-form :is\(input, select, textarea\):focus \{[^}]+outline: 2px solid var\(--green\)/);
  assert.match(css, /\.footer-column a \{[^}]+min-height: 44px/);
});

test('keyboard opening scrolls a covered field above the visible bottom, including a panned visual viewport', () => {
  const h = harness({ fieldTop: 452 });
  h.focus();
  assert.ok(h.classes.has('quote-editing'));
  // The field is repositioned immediately even without keyboard events.
  assert.ok(h.scrolls.length >= 1);
  h.flush();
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
  const before = h.scrolls.length;
  h.swipe(90);
  h.flush();
  assert.equal(h.scrolls.length, before);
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


test('a low phone field is visible immediately even when Safari reports no keyboard resize', () => {
  const h = harness({fieldTop:640});
  h.focus();
  assert.ok(h.scrolls.length === 1);
  assert.ok(h.field.getBoundingClientRect().bottom < 260);
  h.moveField(500); // Safari subsequently pans to the original focus location
  h.flush();
  assert.ok(h.field.getBoundingClientRect().bottom < 260);
});

test('the conservative correction works without VisualViewport', () => {
  const h = harness({fieldTop:600, hasViewport:false});
  h.focus();
  assert.ok(h.field.getBoundingClientRect().bottom < 260);
});

test('a tiny finger movement does not cancel the follow-up correction', () => {
  const h = harness({fieldTop:620});
  h.focus();
  h.swipe(5);
  h.moveField(520);
  h.flush();
  assert.ok(h.field.getBoundingClientRect().bottom < 260);
});

test('tapping a still-focused field after closing the keyboard starts a new correction', () => {
  const h = harness({fieldTop:600});
  h.focus();
  h.resize(310);
  h.flush();
  h.resize(730);
  h.flush();
  assert.ok(!h.classes.has('quote-editing'));
  h.moveField(630);
  h.click();
  assert.ok(h.classes.has('quote-editing'));
  assert.ok(h.field.getBoundingClientRect().bottom < 260);
});

test('a native select does not assume the text keyboard will open', () => {
  const h = harness({select:true,fieldTop:480});
  h.focus();
  h.flush();
  assert.equal(h.scrolls.length, 0);
});

test('late automatic panning is corrected when typing without a resize event', () => {
  const h = harness({fieldTop:600});
  h.focus();
  h.flush();
  h.moveField(570);
  h.form.emit('input',{target:h.field});
  assert.ok(h.field.getBoundingClientRect().bottom < 260);
});
