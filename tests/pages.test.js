import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { htmlPages, render, root, scriptFiles, versionImports } from '../scripts/build.mjs';

const pages = htmlPages();

test('every page is in step with the partials (run `npm run build`)', () => {
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    assert.equal(html, render(html), `${relative(root, page)} is out of date`);
  }
});

test('every script tags its imports with the current asset version (run `npm run build`)', () => {
  for (const file of scriptFiles()) {
    const js = readFileSync(file, 'utf8');
    assert.equal(js, versionImports(js), `${relative(root, file)} is out of date`);
  }
});

test('no page offers scanning: the site only makes codes', () => {
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    assert.doesNotMatch(html, /panel-scan|#scan"|Scan a code|getUserMedia/, relative(root, page));
  }
});

test('every page carries the SEO essentials', () => {
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    const name = relative(root, page);
    assert.match(html, /<title>[^<]{20,70}<\/title>/, `${name}: title of 20-70 characters`);
    assert.match(html, /<meta name="description" content="[^"]{70,160}">/, `${name}: description of 70-160 characters`);
    assert.match(html, /<link rel="canonical" href="https:\/\/winkleqr\.com\/[^"]*">/, `${name}: canonical URL`);
    assert.match(html, /<meta property="og:image" content="https:\/\/winkleqr\.com\/img\/og-image\.png">/, `${name}: share image`);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${name}: exactly one h1`);
    for (const tag of html.match(/<img [^>]*>/g) ?? []) {
      assert.match(tag, / width="\d+" height="\d+"/, `${name}: image size set to avoid layout shift: ${tag}`);
    }
  }
});

test('the sitemap lists every page by its canonical URL', () => {
  const sitemap = readFileSync(`${root}/sitemap.xml`, 'utf8');
  for (const page of pages) {
    const canonical = readFileSync(page, 'utf8').match(/<link rel="canonical" href="([^"]+)">/)[1];
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `sitemap is missing ${canonical}`);
  }
});
