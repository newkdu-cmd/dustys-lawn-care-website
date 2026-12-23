import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = await readFile(new URL('../script.js', import.meta.url), 'utf8');
const form = html.match(/<form class="quote-form[\s\S]*?<\/form>/)?.[0] ?? '';

test('contact group explains one method is required and each field is individually optional', () => {
  const group = form.match(/<fieldset class="contact-method"[\s\S]*?<\/fieldset>/)?.[0] ?? '';
  assert.match(group, /Enter a phone number or email address \(or both\)/);
  for (const name of ['phone','email']) {
    const input = group.match(new RegExp('<input[^>]*name="' + name + '"[^>]*>'))?.[0] ?? '';
    assert.ok(input);
    assert.doesNotMatch(input, /\brequired\b/);
    assert.match(input, /aria-describedby="contact-method-hint"/);
  }
  assert.match(group, /type="tel" name="phone"/);
  assert.match(group, /type="email" name="email"/);
  for (const name of ['name','property_address']) {
    assert.match(form, new RegExp('name="' + name + '"[^>]*required'));
  }
});

function setup(initialPhone = '', initialEmail = '') {
  const field = value => ({
    value, message: '',
    setCustomValidity(message) { this.message = message; }
  });
  const phone = field(initialPhone), email = field(initialEmail);
  const events = new Map(), globalEvents = new Map();
  const quote = {
    elements: { namedItem: name => ({ phone, email })[name] },
    addEventListener: (event, fn) => events.set(event, fn),
  };
  const contactScript = script.slice(script.indexOf('const quoteForm = document.querySelector'));
  vm.runInNewContext(contactScript, {
    document: { querySelector: () => quote },
    addEventListener: (event, fn) => globalEvents.set(event, fn),
  });
  return { phone,email,events,globalEvents };
}

test('phone only, email only and both contact methods pass the contact requirement', () => {
  for (const [phone,email] of [['5195550101',''],['','customer@example.invalid'],['5195550101','customer@example.invalid']]) {
    assert.equal(setup(phone,email).phone.message,'');
  }
});

test('blank or whitespace-only contact is rejected and typing or clearing either field immediately revalidates', () => {
  const m = setup('  ','');
  assert.match(m.phone.message,/Please enter a phone number or email address/);
  m.email.value = 'customer@example.invalid';
  m.events.get('input')();
  assert.equal(m.phone.message,'');
  m.email.value = '';
  m.events.get('change')();
  assert.notEqual(m.phone.message,'');
  m.phone.value = '5195550101';
  m.events.get('input')();
  assert.equal(m.phone.message,'');
  m.phone.value = '';
  m.events.get('click')();
  assert.notEqual(m.phone.message,'');
});

test('autofill, back navigation and keyboard entry recalculate the contact requirement before native validation', () => {
  const m = setup();
  m.email.value = 'customer@example.invalid';
  m.globalEvents.get('pageshow')();
  assert.equal(m.phone.message,'');
  m.email.value = '';
  m.events.get('keydown')();
  assert.notEqual(m.phone.message,'');
  m.phone.value = '5195550101';
  m.events.get('focusin')();
  assert.equal(m.phone.message,'');
});
