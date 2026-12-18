import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linksPage, linkValue } from '../assets/js/lib/payload/encode.js';
import { parseLinksPage, resolveLink, inkOn } from '../assets/js/lib/links/page.js';
import { SITES, siteIcon } from '../assets/js/lib/links/sites.js';

// The expected strings are the examples in docs/CODE-TYPES.md: both apps test the same ones.

test('a links page packs everything after the #', () => {
  assert.equal(
    linksPage({
      title: ' Rahman ', about: 'My Socials', theme: 0,
      links: [
        { site: 'yt', value: '@rahman', caption: 'subscribe' },
        { site: 'gh', value: 'github.com/rahman', caption: 'give us stars' },
        { site: 'ig', value: 'rahman', caption: 'Reels & more ~ daily' },
      ],
    }),
    'https://winkleqr.com/l/#1~Rahman~My+Socials~0~yt~rahman~subscribe~gh~github.com/rahman~give+us+stars~ig~rahman~Reels+%26+more+%7E+daily',
  );
});

test('numbers, email, own colour, empty rows and unknown sites', () => {
  assert.equal(
    linksPage({
      title: 'Café  Uno', about: 'Line one\r\nLine two', theme: '#0F766E',
      links: [
        { site: 'wa', value: '+91 98765 43210', caption: '' },
        { site: 'ph', value: '0091 98765 43210', caption: 'Call us' },
        { site: 'em', value: ' hi@cafe.in ', caption: '' },
        { site: 'ig', value: '   ', caption: 'skipped' },
        { site: 'nope', value: 'cafe.in/menu', caption: 'Menu' },
      ],
    }),
    'https://winkleqr.com/l/#1~Caf%C3%A9+Uno~Line+one%0ALine+two~0f766e~wa~919876543210~~ph~%2B919876543210~Call+us~em~hi@cafe.in~~web~cafe.in/menu~Menu',
  );
});

test('no title or no usable link means nothing to encode', () => {
  assert.equal(linksPage({ title: '', links: [{ site: 'ig', value: 'a' }] }), '');
  assert.equal(linksPage({ title: 'A', links: [{ site: 'ig', value: ' ' }] }), '');
});

test('at most eight links are kept', () => {
  const links = Array.from({ length: 10 }, (_, i) => ({ site: 'gh', value: `u${i}`, caption: '' }));
  assert.equal(parseLinksPage(new URL(linksPage({ title: 'A', links })).hash).links.length, 8);
});

test('link values: usernames, pasted links and http', () => {
  assert.equal(linkValue('ig', ' @winkle qr '), 'winkleqr');
  assert.equal(linkValue('ig', 'https://www.instagram.com/winkleqr/'), 'www.instagram.com/winkleqr/');
  assert.equal(linkValue('web', 'http://old.example'), 'http://old.example');
  assert.equal(linkValue('sp', 'open.spotify.com/user/x'), 'open.spotify.com/user/x');
  assert.equal(linkValue('wa', '00'), '');
});

test('the page reads back what was packed', () => {
  const text = linksPage({
    title: 'Rahman', about: 'Hi\nthere', theme: 2,
    links: [
      { site: 'yt', value: '@rahman', caption: 'subscribe' },
      { site: 'wa', value: '+91 98765 43210', caption: 'Chat' },
      { site: 'web', value: 'example.com/a b', caption: 'x ~ y' },
    ],
  });
  const page = parseLinksPage(new URL(text).hash);
  assert.equal(page.title, 'Rahman');
  assert.equal(page.about, 'Hi\nthere');
  assert.equal(page.colour, '#c2416b');
  assert.deepEqual(page.links.map((l) => [l.site, l.name, l.href, l.caption]), [
    ['yt', 'YouTube', 'https://www.youtube.com/@rahman', 'subscribe'],
    ['wa', 'WhatsApp', 'https://wa.me/919876543210', 'Chat'],
    ['web', 'example.com', 'https://example.com/a%20b', 'x ~ y'],
  ]);
});

test('only web, mail and phone addresses are ever opened', () => {
  assert.equal(resolveLink('web', 'javascript:alert(1)', ''), null);
  assert.equal(resolveLink('ig', 'javascript:alert(1)', ''), null);
  assert.equal(resolveLink('web', 'data:text/html,hi', ''), null);
  assert.equal(resolveLink('em', 'a@b.co?bcc=x@y.z', ''), null);
  assert.equal(resolveLink('ph', 'tel:123', ''), null);
  assert.equal(resolveLink('wa', '12', ''), null);
});

test('a link that is not on the site it claims shows as a plain website with its real address', () => {
  const fake = resolveLink('ig', 'instagram.com.evil.example/login', 'Instagram');
  assert.equal(fake.site, 'web');
  assert.equal(fake.name, 'instagram.com.evil.example');
  const real = resolveLink('ig', 'www.instagram.com/winkleqr', '');
  assert.equal(real.site, 'ig');
  assert.equal(resolveLink('yt', 'm.youtube.com/@a', '').site, 'yt');
});

test('usernames are encoded into the address', () => {
  assert.equal(resolveLink('gh', 'a?b#c', '').href, 'https://github.com/a%3Fb%23c');
});

test('broken or foreign addresses give no page', () => {
  assert.equal(parseLinksPage(''), null);
  assert.equal(parseLinksPage('#2~A~~0~ig~a~'), null);
  assert.equal(parseLinksPage('#1~~~0~ig~a~'), null);
  assert.equal(parseLinksPage("#1~A~%E0%A4~0~ig~a~").about, "", "bad escapes read as empty");
  assert.equal(parseLinksPage('#1~A~~zz~ig~a~').colour, '#527ac9');
});

test('every site has an icon and a readable mark colour', () => {
  for (const key of Object.keys(SITES)) {
    assert.match(siteIcon(key), /<circle [^>]*fill="#[0-9a-f]{6}"/, key);
  }
  assert.equal(inkOn('#fffc00'), '#16181c');
  assert.equal(inkOn('#1f2328'), '#ffffff');
  for (const colour of ['#527ac9', '#c2416b', '#2f8f5b', '#7a5af8', '#d9622b']) assert.equal(inkOn(colour), '#ffffff', colour);
});
