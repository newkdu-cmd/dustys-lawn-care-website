import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = await readFile(new URL('../script.js', import.meta.url), 'utf8');
const thanks = await readFile(new URL('../thanks.html', import.meta.url), 'utf8');
const form = index.match(/<form class="quote-form[\s\S]*?<\/form>/)?.[0] ?? '';

test('quote form posts directly to the configured FormSubmit mailbox', () => {
  assert.match(form, /action="https:\/\/formsubmit\.co\/dustin@dustyslawncare\.ca"/);
  assert.match(form, /method="POST"/);
});

test('FormSubmit control fields use absolute live-site URLs', () => {
  assert.match(form, /name="_next" value="https:\/\/www\.dustyslawncare\.ca\/thanks\.html"/);
  assert.match(form, /name="_url" value="https:\/\/www\.dustyslawncare\.ca\/#quote"/);
  assert.match(form, /name="_subject" value="New quote request from Dusty's Lawn Care website"/);
  assert.match(form, /name="_template" value="table"/);
});

test('all required customer fields are named and spam controls remain enabled', () => {
  for (const name of ['name', 'phone', 'email', 'property_address', 'property_type', 'service', 'privacy_consent']) {
    assert.match(form, new RegExp(`name="${name}"[^>]*required|required[^>]*name="${name}"`));
  }
  assert.match(form, /name="_honey"/);
  assert.doesNotMatch(form, /name="_captcha"\s+value="false"/);
});

test('diagnostic fields identify the deployed form version and source', () => {
  assert.match(form, /name="submission_source" value="Dusty's website quote form"/);
  assert.match(form, /name="form_version" value="2026-12-delivery-diagnostics"/);
});

test('site JavaScript does not intercept or replace native FormSubmit delivery', () => {
  assert.doesNotMatch(script, /preventDefault\s*\(/);
  assert.doesNotMatch(script, /formsubmit\.co|\/ajax\//i);
});

test('confirmation page uses the approved customer-facing message and contact links', () => {
  assert.match(thanks, /Thank you for contacting Dusty's Lawn Care &amp; Services\. Your request has been submitted for processing\. If your inquiry is urgent, please call us directly at \(519\) 333-8157\./);
  assert.doesNotMatch(thanks, /third-party form service|email delivery|business mailbox/i);
  assert.match(thanks, /tel:\+15193338157/);
  assert.match(thanks, /mailto:dustin@dustyslawncare\.ca/);
});
