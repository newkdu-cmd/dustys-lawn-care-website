import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('about section introduces Dustin with both authentic, lightweight photographs', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const about = html.match(/<section class="intro section" id="about">[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(about, /Meet Dustin\./);
  for (const filename of ['dustin-mowing-1.webp', 'dustin-mowing-2.webp']) {
    const path = 'assets/team/' + filename;
    assert.ok(about.includes('src="' + path + '"'));
    const image = await readFile(new URL('../' + path, import.meta.url));
    assert.equal(image.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(image.length < 300000);
  }
  const css = await readFile(new URL('../overrides.css', import.meta.url), 'utf8');
  assert.match(css, /\.owner-photo-grid img[^}]+object-fit: cover/);
  assert.match(css, /@media \(max-width: 480px\)\s*\{\s*\.owner-photo-grid \{ grid-template-columns: minmax\(0,1fr\)/);
});
