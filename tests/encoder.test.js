import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeText, maxByteCapacity, numRawDataModules, alignmentPatternPositions, QrCapacityError,
} from '../assets/js/lib/qr/encoder.js';

test('picks the smallest version that fits', () => {
  assert.equal(encodeText('HELLO WORLD', { ecc: 'Q' }).version, 1);
  assert.equal(encodeText('https://winkleqr.com/app/', { ecc: 'M' }).version, 2);
});

test('symbol size is 4 * version + 17 and the matrix is square', () => {
  for (const v of [1, 7, 40]) {
    const qr = encodeText('x', { minVersion: v });
    assert.equal(qr.version, v);
    assert.equal(qr.size, v * 4 + 17);
    assert.equal(qr.modules.length, qr.size);
    assert.ok(qr.modules.every((row) => row.length === qr.size));
  }
});

test('finder patterns sit in three corners', () => {
  const { modules, size } = encodeText('finders');
  for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    assert.equal(modules[y][x], 1, 'outer ring is dark');
    assert.equal(modules[y + 1][x + 1], 0, 'inner ring is light');
    assert.equal(modules[y + 3][x + 3], 1, 'centre is dark');
  }
});

test('dense modes stretch further than bytes', () => {
  const digits = '1'.repeat(41);
  const alnum = 'A'.repeat(25);
  assert.equal(encodeText(digits, { ecc: 'L' }).version, 1); // 41 digits is exactly 1-L numeric capacity
  assert.equal(encodeText(alnum, { ecc: 'L' }).version, 1);
  assert.equal(encodeText('a'.repeat(18), { ecc: 'L' }).version, 2); // 17 bytes fit 1-L, 18 do not
});

test('honours a forced mask and rejects bad options', () => {
  assert.equal(encodeText('mask', { mask: 5 }).mask, 5);
  assert.throws(() => encodeText('x', { mask: 8 }), RangeError);
  assert.throws(() => encodeText('x', { ecc: 'Z' }), RangeError);
  assert.throws(() => encodeText('x', { minVersion: 41 }), RangeError);
});

test('fails clearly when the text is too long', () => {
  assert.equal(maxByteCapacity('L'), 2953);
  assert.equal(maxByteCapacity('H'), 1273);
  assert.doesNotThrow(() => encodeText('x'.repeat(2953), { ecc: 'L' }));
  assert.throws(() => encodeText('x'.repeat(2954), { ecc: 'L' }), QrCapacityError);
});

test('multi-byte text is stored as UTF-8', () => {
  // 3 bytes per character: 6 characters = 18 bytes, one more than 1-L holds.
  assert.equal(encodeText('こんにちは世', { ecc: 'L' }).version, 2);
});

test('capacity tables match the spec at the edges', () => {
  assert.equal(numRawDataModules(1), 208);
  assert.equal(numRawDataModules(40), 29648);
  assert.deepEqual(alignmentPatternPositions(1), []);
  assert.deepEqual(alignmentPatternPositions(7), [6, 22, 38]);
  assert.deepEqual(alignmentPatternPositions(32), [6, 34, 60, 86, 112, 138]);
  assert.deepEqual(alignmentPatternPositions(40), [6, 30, 58, 86, 114, 142, 170]);
});

test('output is deterministic', () => {
  assert.deepEqual(encodeText('same input'), encodeText('same input'));
});
