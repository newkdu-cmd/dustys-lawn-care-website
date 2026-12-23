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
    getBoundingClientRect: () => ({ top, bottom: top + fieldHeight, height:fieldHeight }),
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
  assert.match(html, /<script src="quote-mobile\.js\?v=20261223-stable-focus"><\/script>/);
  assert.match(css, /html\.quote-editing \.site-header, html\.quote-editing \.mobile-actions \{ visibility: hidden; pointer-events: none; \}/);
  assert.match(css, /html\.quote-editing \{ scroll-behavior: auto/);
  assert.match(css, /\.quote-form :is\(input, select, textarea\):focus \{[^}]+outline: 2px solid var\(--green\)/);
  assert.match(css, /\.footer-column a \{[^}]+min-height: 44px/);
});


test('focus lets Safari position the field first, then corrects a covered field once', () => {
  const h = harness({fieldTop:620});
  h.focus();
  assert.ok(h.classes.has('quote-editing'));
  assert.equal(h.scrolls.length, 0);
  h.resize(450);
  h.resize(360, 12);
  h.resize(320, 36);
  h.flush();
  assert.equal(h.scrolls.length, 1);
  assert.ok(h.field.getBoundingClientRect().bottom <= 36 + 320 - 36);
  assert.equal(h.scrolls[0].behavior, 'instant');
});

test('native scrolling that already exposed a field gets no correction', () => {
  const h = harness({fieldTop:570});
  h.focus();
  h.resize(320);
  h.moveField(80);
  h.flush();
  assert.equal(h.scrolls.length, 0);
});

test('scroll/resize event storms cannot trigger a second correction', () => {
  const h = harness({fieldTop:620});
  h.focus();
  h.resize(320, 36);
  h.flush();
  assert.equal(h.scrolls.length, 1);
  for (let i=0; i<8; i++) {
    h.moveField(500+i);
    h.resize(320-i, 36+i);
    h.viewport.emit('scroll');
    h.win.emit('resize');
    h.form.emit('input',{target:h.field});
    h.flush();
  }
  assert.equal(h.scrolls.length, 1);
});

test('an intentional swipe cancels the single pending adjustment', () => {
  const h = harness({fieldTop:620});
  h.focus();
  h.resize(320);
  h.swipe(90);
  h.flush();
  assert.equal(h.scrolls.length,0);
});

test('blur restores header; keyboard closing restores it even before blur', () => {
  const h = harness();
  h.focus();
  h.resize(320);
  h.flush();
  assert.ok(h.classes.has('quote-editing'));
  h.resize(730);
  h.flush();
  assert.equal(h.classes.has('quote-editing'),false);
  h.focus();
  h.blur();
  h.flush();
  assert.equal(h.classes.has('quote-editing'),false);
});

test('desktop fields are not scrolled or covered by editing styles', () => {
  const h = harness({mobile:false});
  h.focus();
  h.resize(320);
  h.flush();
  assert.equal(h.scrolls.length,0);
  assert.equal(h.classes.has('quote-editing'),false);
});

test('a tall description whose start is hidden is positioned once', () => {
  const h = harness({fieldTop:400,fieldHeight:300});
  h.focus();
  h.resize(244);
  h.flush();
  assert.equal(h.scrolls.length,1);
  const rect = h.field.getBoundingClientRect();
  assert.ok(rect.top >= 12 && rect.top <= 45);
  h.form.emit('input',{target:h.field});
  h.viewport.emit('scroll');
  h.flush();
  assert.equal(h.scrolls.length,1);
});

test('a tall description whose start is visible does not fight native caret scrolling', () => {
  const h = harness({fieldTop:36,fieldHeight:300});
  h.focus();
  h.resize(244);
  h.flush();
  assert.equal(h.scrolls.length,0);
});

test('a low phone field receives one adjustment even with no viewport resize', () => {
  const h = harness({fieldTop:640});
  h.focus();
  assert.equal(h.scrolls.length,0);
  h.flush();
  assert.equal(h.scrolls.length,1);
  assert.ok(h.field.getBoundingClientRect().bottom < 293);
});

test('fallback works without VisualViewport', () => {
  const h = harness({fieldTop:600,hasViewport:false});
  h.focus();
  h.flush();
  assert.equal(h.scrolls.length,1);
  assert.ok(h.field.getBoundingClientRect().bottom < 293);
});

test('tiny touch movement does not cancel the only correction', () => {
  const h = harness({fieldTop:620});
  h.focus();
  h.swipe(5);
  h.flush();
  assert.equal(h.scrolls.length,1);
});

test('tapping the still-focused field after closing the keyboard permits one new adjustment', () => {
  const h = harness({fieldTop:600});
  h.focus();
  h.resize(310);
  h.flush();
  assert.equal(h.scrolls.length,1);
  h.resize(730);
  assert.ok(!h.classes.has('quote-editing'));
  h.moveField(630);
  h.click();
  h.resize(310);
  h.flush();
  assert.ok(h.classes.has('quote-editing'));
  assert.equal(h.scrolls.length,2);
});

test('native select never schedules automatic scrolling', () => {
  const h = harness({select:true,fieldTop:480});
  h.focus();
  h.flush();
  assert.equal(h.scrolls.length,0);
});

test('typing while a field is focused cannot trigger any additional scrolling', () => {
  const h = harness({fieldTop:600});
  h.focus();
  h.flush();
  const count = h.scrolls.length;
  h.moveField(570);
  h.form.emit('input',{target:h.field});
  h.flush();
  assert.equal(h.scrolls.length,count);
});

test('blurring before the delay cancels the correction', () => {
  const h = harness({fieldTop:620});
  h.focus();
  h.blur();
  h.flush();
  assert.equal(h.scrolls.length,0);
});
