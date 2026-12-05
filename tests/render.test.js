import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeText } from '../assets/js/lib/qr/encoder.js';
import { toSvg, pathData } from '../assets/js/lib/qr/render.js';
import { contrastRatio, scanability } from '../assets/js/lib/color.js';

const qr = encodeText('render me');

test('svg viewBox includes the quiet zone', () => {
  assert.match(toSvg(qr), new RegExp(`viewBox="0 0 ${qr.size + 8} ${qr.size + 8}"`));
  assert.match(toSvg(qr, { margin: 0 }), new RegExp(`viewBox="0 0 ${qr.size} ${qr.size}"`));
});

test('unsafe colours never reach the markup', () => {
  const svg = toSvg(qr, { dark: 'red" onload="alert(1)', light: 'url(x)' });
  assert.doesNotMatch(svg, /onload|url\(/);
  assert.match(svg, /fill="#000000"/);
  assert.match(svg, /fill="#ffffff"/);
});

test('transparent background omits the backing rect', () => {
  assert.doesNotMatch(toSvg(qr, { light: 'transparent' }), /<rect/);
});

test('every shape produces a path for each dark module', () => {
  const dark = qr.modules.flat().reduce((n, row) => n + row.reduce((a, b) => a + b, 0), 0);
  assert.ok(dark > 0);
  const circles = (pathData(qr, { shape: 'dots' }).match(/a0\.42/g) ?? []).length / 2;
  const finderDark = 3 * (24 + 9); // ring + centre per finder
  assert.equal(circles, dark - finderDark);
  assert.ok(pathData(qr, { shape: 'square' }).length < pathData(qr, { shape: 'rounded' }).length, 'runs are merged');
});

test('contrast checks catch unreadable colours', () => {
  assert.equal(Math.round(contrastRatio('#000', '#fff')), 21);
  assert.equal(scanability('#000000', '#ffffff').level, 'good');
  assert.equal(scanability('#ffffff', '#000000').level, 'bad');
  assert.equal(scanability('#bbbbbb', '#ffffff').level, 'bad');
  assert.equal(scanability('#000000', 'transparent').level, 'warn');
});
