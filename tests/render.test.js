import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeText } from '../assets/js/lib/qr/encoder.js';
import { EyeShapes, Plates, Shapes, toSvg } from '../assets/js/lib/qr/render.js';
import { Frames, toFramedSvg } from '../assets/js/lib/qr/frame.js';
import { READY_STYLES, errorCorrectionFor, inksOf, tooDense } from '../assets/js/lib/qr/styles.js';
import { iconNames } from '../assets/js/lib/icons.js';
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

test('every shape draws each dark module outside the corner eyes', () => {
  const dark = qr.modules.reduce((n, row) => n + row.reduce((a, b) => a + b, 0), 0);
  const expected = dark - 3 * (24 + 9); // ring + centre per eye
  const dots = (shape) => toSvg(qr, { shape }).match(/<path [^>]*d="([^"]*)"/)[1];
  for (const shape of ['dots', 'diamond', 'rounded']) assert.equal(dots(shape).match(/M/g).length, expected, shape);
  assert.ok(dots('square').length < dots('rounded').length, 'runs are merged');
});

test('no combination of shapes, fills, logos and frames leaves a broken number in the markup', () => {
  for (const shape of Shapes) for (const eyeFrame of EyeShapes) for (const eyeBall of EyeShapes) for (const frame of Frames) {
    const svg = toFramedSvg(qr, { shape, eyeFrame, eyeBall, frame, caption: 'Hi', fill: 'linear', logo: 'heart' });
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/);
  }
});

test('a logo clears the middle of the code for every icon and plate', () => {
  const plain = toSvg(qr).length;
  for (const logo of iconNames) for (const plate of Plates) {
    const svg = toSvg(qr, { logo, plate });
    assert.match(svg, /viewBox="1 1 22 22"/);
    assert.notEqual(svg.length, plain);
  }
});

test('typed captions are escaped and bad style values ignored', () => {
  const svg = toFramedSvg(qr, { frame: 'banner', caption: '<script>"&', frameColour: 'url(x)', shape: 'x"', logo: 'data:image/svg+xml,<svg/>' });
  assert.match(svg, /&lt;script&gt;&quot;&amp;/);
  assert.doesNotMatch(svg, /<script|url\(x|x"|image\/svg/);
});

test('gradients on one page never share an id', () => {
  const id = () => toSvg(qr, { fill: 'radial' }).match(/id="([^"]+)"/)[1];
  assert.notEqual(id(), id());
});

test('a transparent code in a frame keeps the frame colour out of the code', () => {
  const svg = toFramedSvg(qr, { frame: 'card', light: 'transparent', caption: 'Hi' });
  assert.match(svg, /fill-rule="evenodd"/);
  assert.doesNotMatch(svg, /#ffffff" d|<rect/);
});

test('ready-made styles are readable, and styles get the error correction they need', () => {
  assert.equal(READY_STYLES.length, 9);
  for (const { name, style } of READY_STYLES) assert.equal(scanability(inksOf(style), style.light).level, 'good', name);
  assert.equal(errorCorrectionFor({ ...READY_STYLES[0].style }, 'M'), 'M');
  assert.equal(errorCorrectionFor({ ...READY_STYLES[1].style }, 'L'), 'Q');
  assert.equal(errorCorrectionFor({ ...READY_STYLES[0].style, logo: 'star' }, 'L'), 'H');
});

test('long text with a logo in separate dots is flagged', () => {
  assert.ok(tooDense(81, { logo: 'star', shape: 'dots' }));
  assert.ok(!tooDense(81, { logo: 'star', shape: 'rounded' }));
  assert.ok(!tooDense(81, { logo: null, shape: 'dots' }));
});

test('the weakest colour of a gradient decides the contrast', () => {
  assert.equal(scanability(['#000000', '#dddddd'], '#ffffff').level, 'bad');
});

test('contrast checks catch unreadable colours', () => {
  assert.equal(Math.round(contrastRatio('#000', '#fff')), 21);
  assert.equal(scanability('#000000', '#ffffff').level, 'good');
  assert.equal(scanability('#ffffff', '#000000').level, 'bad');
  assert.equal(scanability('#bbbbbb', '#ffffff').level, 'bad');
  assert.equal(scanability('#000000', 'transparent').level, 'warn');
});
