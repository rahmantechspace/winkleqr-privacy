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

test('a backslash in a Wi-Fi name or password is escaped too', () => {
  assert.equal(encode.wifi({ ssid: 'Home', password: 'a\\b;c' }), 'WIFI:T:WPA;S:Home;P:a\\\\b\\;c;;');
});

test('contact is a CRLF vCard 3.0 that splits the family name', () => {
  assert.equal(
    encode.contact({ name: 'Ada King Lovelace', phone: '+44 1', email: '' }),
    'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada King;;;\r\nFN:Ada King Lovelace\r\nTEL:+44 1\r\nEND:VCARD',
  );
  assert.equal(encode.contact({ name: 'Cher' }), 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Cher;;;\r\nFN:Cher\r\nEND:VCARD');
  assert.equal(encode.escapeVCard('a,b;c\\d\r\ne'), 'a\\,b\\;c\\\\d\\ne');
});

test('numbers keep only what can be dialled', () => {
  assert.equal(encode.phone('+44 (20) 7946-0000'), 'tel:+442079460000');
  assert.equal(encode.phone('0091 98765 43210'), 'tel:+919876543210');
  assert.equal(encode.phone('call me'), '');
  assert.equal(encode.phone('+'), '');
  assert.equal(encode.phone('00'), '');
  assert.equal(encode.sms({ number: '00', message: 'Hi' }), '');
  assert.equal(encode.sms({ number: '+91 98765 43210', message: ' Hi: there ' }), 'SMSTO:+919876543210:Hi: there');
  assert.equal(encode.sms({ number: '', message: 'Hi' }), '');
  assert.equal(encode.whatsapp({ number: '+91 98765 43210', message: 'Hi & bye' }), 'https://wa.me/919876543210?text=Hi%20%26%20bye');
  assert.equal(encode.whatsapp({ number: '+919876543210' }), 'https://wa.me/919876543210');
});

test('email carries an encoded subject and message', () => {
  assert.equal(encode.email({ to: ' ada+qr@example.com ' }), 'mailto:ada+qr@example.com');
  assert.equal(
    encode.email({ to: 'ada@example.com', subject: 'Tea & cake?', body: 'Hi\nAda' }),
    'mailto:ada@example.com?subject=Tea%20%26%20cake%3F&body=Hi%0D%0AAda',
  );
  assert.equal(encode.email({ subject: 'x' }), '');
});

test('profiles accept a name, an @name or a pasted link', () => {
  for (const typed of ['winkleqr', '@winkleqr', ' @winkle qr ']) assert.equal(encode.instagram(typed), 'https://www.instagram.com/winkleqr');
  assert.equal(encode.instagram('instagram.com/winkleqr'), 'https://instagram.com/winkleqr');
  assert.equal(encode.facebook('https://fb.com/x'), 'https://fb.com/x');
  assert.equal(encode.facebook('winkle.qr'), 'https://www.facebook.com/winkle.qr');
  assert.equal(encode.instagram('@'), '');
});

test('a place becomes a map search and a pasted map link is kept', () => {
  assert.equal(encode.location('Gateway of India, Mumbai'), 'https://www.google.com/maps/search/?api=1&query=Gateway%20of%20India%2C%20Mumbai');
  assert.equal(encode.location('https://maps.app.goo.gl/x'), 'https://maps.app.goo.gl/x');
});

test('an event is an iCalendar entry in local time, an hour long unless told otherwise', () => {
  assert.equal(
    encode.event({ title: 'Tea; cake', place: 'Hall 1, Pune', start: '2027-02-28T23:30' }),
    ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'SUMMARY:Tea\\; cake', 'LOCATION:Hall 1\\, Pune', 'DTSTART:20270228T233000', 'DTEND:20270301T003000', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'),
  );
  assert.match(encode.event({ title: 'A', start: '2027-03-01T10:00', end: '2027-03-01T12:15' }), /DTEND:20270301T121500/);
  assert.match(encode.event({ title: 'A', start: '2027-03-01T10:00', end: '2027-03-01T09:00' }), /DTEND:20270301T110000/);
  assert.equal(encode.event({ title: 'A', start: '' }), '');
});
