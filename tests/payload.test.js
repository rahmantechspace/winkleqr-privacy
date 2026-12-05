import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as encode from '../assets/js/lib/payload/encode.js';
import { parse, hostOfUrl } from '../assets/js/lib/payload/parse.js';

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

test('what the encoder writes, the parser reads back', () => {
  const wifi = parse(encode.wifi({ ssid: 'My;Net', password: 'p,w', security: 'WPA' }));
  assert.deepEqual([wifi.type, wifi.ssid, wifi.password, wifi.security], ['wifi', 'My;Net', 'p,w', 'WPA']);
  const card = parse(encode.contact({ name: 'Ada Lovelace', phone: '123', email: 'ada@x.org' }));
  assert.deepEqual([card.type, card.name, card.phones, card.emails], ['contact', 'Ada Lovelace', ['123'], ['ada@x.org']]);
});

test('urls expose a lower-cased host so lookalikes stand out', () => {
  const p = parse('HTTPS://PayPa1.COM.evil.io/Login');
  assert.equal(p.type, 'url');
  assert.equal(p.host, 'paypa1.com.evil.io');
  assert.equal(p.url, 'https://paypa1.com.evil.io/Login');
  assert.equal(parse('www.example.org/x').url, 'https://www.example.org/x');
  assert.equal(hostOfUrl('https://user@sub.Example.com:8443/p'), 'sub.example.com');
});

test('never turns a javascript: or data: string into a link', () => {
  assert.equal(parse('javascript:alert(1)').type, 'text');
  assert.equal(parse('data:text/html,<b>x</b>').type, 'text');
});

test('reads the other common formats', () => {
  assert.deepEqual(parse('MECARD:N:Lovelace,Ada;TEL:1;;').name, 'Ada Lovelace');
  assert.deepEqual(parse('tel:+1%20555;ext=2'), { type: 'phone', raw: 'tel:+1%20555;ext=2', number: '+1 555' });
  const sms = parse('SMSTO:+123:Hello there');
  assert.deepEqual([sms.type, sms.number, sms.message], ['sms', '+123', 'Hello there']);
  const mail = parse('mailto:a@b.co?subject=Hi%20you&body=x');
  assert.deepEqual([mail.address, mail.subject, mail.body], ['a@b.co', 'Hi you', 'x']);
  assert.equal(parse('someone@example.com').type, 'email');
  assert.equal(parse('WIFI:S:"Quoted";T:SAE;P:x;;').security, 'WPA3');
  assert.equal(parse('just words').type, 'text');
  assert.equal(parse('').type, 'text');
});
