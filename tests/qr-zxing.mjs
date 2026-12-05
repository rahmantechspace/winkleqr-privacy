// Generates a spread of QR codes with the site's encoder and has ZXing (Java) verify every one.
// Run: npm run test:zxing   (needs JAVA_HOME and ZXING_JAR; see README.md)
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeText, maxByteCapacity } from '../assets/js/lib/qr/encoder.js';

const here = dirname(fileURLToPath(import.meta.url));
const jar = process.env.ZXING_JAR;
const javaHome = process.env.JAVA_HOME;
if (!jar || !javaHome) {
  console.error('Set ZXING_JAR (zxing core-3.x.jar) and JAVA_HOME (a JDK) first.');
  process.exit(2);
}

const samples = [
  '', '0', '01234567', '8675309', 'HELLO WORLD', 'HTTPS://WINKLEQR.COM/', 'https://winkleqr.com/app/',
  'WIFI:T:WPA;S:Home \;Net;P:p@ss\\:word;;', 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nEND:VCARD',
  'Grüße aus Köln', 'こんにちは世界', 'emoji 🎉👍 ok', 'mixed 123 ABC abc !@#',
];
const cases = [];
const add = (text, opts) => cases.push({ text, ...opts });
for (const ecc of ['L', 'M', 'Q', 'H']) {
  for (const text of samples) add(text, { ecc });
  // Fill every version 1-40 by length, in all three modes.
  const max = maxByteCapacity(ecc);
  for (let v = 1; v <= 40; v++) {
    const n = Math.max(1, Math.round((max * v * v) / 1600));
    add('a'.repeat(n).replace(/a/g, (_, i) => String.fromCharCode(97 + (i % 26))), { ecc });
    add('7'.repeat(Math.round(n * 2.4)), { ecc });
    add('Z9'.repeat(Math.round(n * 0.7)), { ecc });
  }
  for (let mask = 0; mask < 8; mask++) add('mask test ' + mask, { ecc, mask });
  add('x'.repeat(max), { ecc }); // exactly at capacity
}

const lines = cases.map((c, i) => {
  const qr = encodeText(c.text, { ecc: c.ecc, mask: c.mask });
  const rows = qr.modules.map((r) => Array.from(r).join('')).join('/');
  return [i, qr.ecc, qr.mask, qr.version, Buffer.from(c.text, 'utf8').toString('base64'), rows].join('\t');
});
const versions = new Set(lines.map((l) => l.split('\t')[3]));
console.log(`Encoded ${cases.length} codes covering ${versions.size} versions.`);

const out = mkdtempSync(join(tmpdir(), 'winkle-zxing-'));
const javac = join(javaHome, 'bin', 'javac');
const java = join(javaHome, 'bin', 'java');
execFileSync(javac, ['-cp', jar, '-d', out, join(here, 'zxing', 'VerifyQr.java')], { stdio: 'inherit' });
execFileSync(java, ['-cp', `${jar}:${out}`, 'VerifyQr'], { input: lines.join('\n'), stdio: ['pipe', 'inherit', 'inherit'] });
