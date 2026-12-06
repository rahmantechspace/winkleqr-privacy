import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as encode from '../assets/js/lib/payload/encode.js';

// The expected strings match PayloadEncoderTest in the Android app, so both produce identical codes.

test('url adds https only when there is no scheme', () => {
  assert.equal(encode.url('  example.com  '), 'https://example.com');
  assert.equal(encode.url('localhost:3000'), 'https://localhost:3000');
  assert.equal(encode.url('http://x.org'), 'http://x.org');
  assert.equal(encode.url('mailto:a@b.co'), 'mailto:a@b.co');
  assert.equal(encode.url(''), '');
});

test('wifi escapes specials and drops the password on open networks', () => {
  assert.equal(encode.wifi({ ssid: 'Home', password: 'secret' }), 'WIFI:T:WPA;S:Home;P:secret;;');
  assert.equal(encode.wifi({ ssid: 'a;b', password: 'p:w"', security: 'WPA3', hidden: true }), 'WIFI:T:WPA3;S:a\\;b;P:p\\:w\\";H:true;;');
  assert.equal(encode.wifi({ ssid: 'Cafe', password: 'ignored', security: 'OPEN' }), 'WIFI:T:nopass;S:Cafe;;');
});

test('contact is a CRLF vCard 3.0 that splits the family name', () => {
  assert.equal(
    encode.contact({ name: 'Ada King Lovelace', phone: '+44 1', email: '' }),
    'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada King;;;\r\nFN:Ada King Lovelace\r\nTEL:+44 1\r\nEND:VCARD',
  );
  assert.equal(encode.contact({ name: 'Cher' }), 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Cher;;;\r\nFN:Cher\r\nEND:VCARD');
  assert.equal(encode.escapeVCard('a,b;c\\d\r\ne'), 'a\\,b\;c\\\\d\\ne');
});
