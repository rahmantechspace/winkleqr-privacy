import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeText } from '../assets/js/lib/qr/encoder.js';
import { DESIGNS, PAPER, escapeXml, fieldValues, pageFor, renderPoster, wrap } from '../assets/js/lib/poster/designs.js';
import { jpegToPdf } from '../assets/js/lib/pdf.js';

const qr = encodeText('https://winkleqr.com');

test('every design renders a standalone SVG with the code on it', () => {
  const ids = new Set();
  for (const design of DESIGNS) {
    assert.ok(!ids.has(design.id), `duplicate id ${design.id}`);
    ids.add(design.id);
    const svg = renderPoster(design, qr);
    assert.match(svg, new RegExp(`^<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${design.width} ${design.height}"`));
    assert.match(svg, /<path fill="#[0-9a-f]{6}" fill-rule="evenodd" d="M/i, `${design.id}: QR path`);
    assert.ok(svg.endsWith('</svg>'));
  }
});

test('typed words are escaped, never markup', () => {
  const attack = '<script>alert(1)</script>" onload="x';
  for (const design of DESIGNS) {
    const values = Object.fromEntries(design.fields.map((f) => [f.key, attack]));
    const svg = renderPoster(design, qr, {}, values);
    assert.doesNotMatch(svg, /<script|onload="/, design.id);
  }
  assert.equal(escapeXml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});

test('fields fall back to defaults and are trimmed to their limit', () => {
  const design = DESIGNS[0];
  const values = fieldValues(design, { [design.fields[0].key]: 'x'.repeat(500) });
  assert.equal(values[design.fields[0].key].length, design.fields[0].max);
  assert.equal(values[design.fields[1].key], design.fields[1].value);
});

test('wrap keeps words whole and caps the line count', () => {
  assert.deepEqual(wrap('one two three four', 9), ['one two', 'three', 'four']);
  assert.deepEqual(wrap('a b c d e f', 1, 2), ['a', 'b…']);
  assert.deepEqual(wrap('   ', 10), []);
});

test('the PDF is well formed and points at the right byte offsets', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const pdf = jpegToPdf(jpeg, 600, 848, PAPER.a4);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.match(text, /\/MediaBox \[0 0 595\.28 841\.89\]/);
  assert.match(text, /\/Width 600 \/Height 848/);
  const startxref = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(startxref, startxref + 4), 'xref');
  const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(offsets.length, 5);
  offsets.forEach((offset, i) => assert.equal(text.slice(offset, offset + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
});

test('print sizes turn to the poster and keep small margins on small paper', () => {
  const portrait = DESIGNS.find((d) => d.height > d.width);
  const square = DESIGNS.find((d) => d.height === d.width);
  const a4 = pageFor(portrait, PAPER.a4);
  assert.ok(a4.height > a4.width);
  assert.equal(a4.margin, 28);
  const card = pageFor(portrait, PAPER.card);
  assert.ok(card.height > card.width, 'a portrait poster gets a portrait card');
  assert.ok(Math.abs(card.width - 155.91) < 0.01 && Math.abs(card.height - 240.94) < 0.01, '55 x 85 mm');
  assert.ok(card.margin < 10, 'small paper, small margin');
  const sticker = pageFor(square, PAPER.sticker);
  assert.equal(sticker.width, sticker.height);
  for (const paper of Object.values(PAPER)) assert.ok(pageFor(portrait, paper).margin > 0);
});
