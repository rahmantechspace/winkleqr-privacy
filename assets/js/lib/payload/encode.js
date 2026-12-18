import { MAX_LINKS, SITES, THEMES } from '../links/sites.js?v=2f1216a800';

// Form fields -> the raw text stored in a QR code.
// A direct port of the Android app's PayloadEncoder.kt, so a code made on the web and one made in the app
// are byte-for-byte identical. Keep the two in step.

export const WifiSecurity = Object.freeze({ OPEN: 'OPEN', WEP: 'WEP', WPA: 'WPA', WPA3: 'WPA3' });

/** Plain text is encoded exactly as typed. */
export const text = (value) => String(value ?? '');

/** Trims and adds https:// when no scheme is given, so "example.com" becomes a tappable link. */
export function url(value) {
  const trimmed = String(value ?? '').trim();
  if (trimmed === '' || hasScheme(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/** `WIFI:T:WPA;S:Home;P:secret;;` (ZXing barcode-contents spec). Open networks carry no password. */
export function wifi({ ssid, password, security = WifiSecurity.WPA, hidden = false }) {
  let out = `WIFI:T:${wifiType(security)};S:${escapeWifi(ssid ?? '')};`;
  if (security !== WifiSecurity.OPEN && password) out += `P:${escapeWifi(password)};`;
  if (hidden) out += 'H:true;';
  return `${out};`;
}

/**
 * Minimal vCard 3.0 with CRLF line endings. Blank fields are skipped. The last word of the name is the
 * family name ("Ada King Lovelace" -> N:Lovelace;Ada King;;;); FN keeps the name as typed.
 */
export function contact({ name, phone, email }) {
  const fullName = String(name ?? '').trim();
  const tel = String(phone ?? '').trim();
  const mail = String(email ?? '').trim();

  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  if (fullName) {
    const words = fullName.split(/\s+/);
    const family = words.length === 1 ? '' : words[words.length - 1];
    const given = words.length === 1 ? words[0] : words.slice(0, -1).join(' ');
    lines.push(`N:${escapeVCard(family)};${escapeVCard(given)};;;`, `FN:${escapeVCard(fullName)}`);
  }
  if (tel) lines.push(`TEL:${escapeVCard(tel)}`);
  if (mail) lines.push(`EMAIL:${escapeVCard(mail)}`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

// --- the other types, made the same way by both apps (docs/CODE-TYPES.md) ---------------------

/** A number as dialled: digits, with a leading + kept and 00 turned into +. */
export function dialable(value) {
  const raw = String(value ?? '').trim();
  const digits = raw.replace(/[^\d*#]/g, '');
  if (raw.startsWith('+')) return digits && `+${digits}`;
  if (!digits.startsWith('00')) return digits;
  return digits.length > 2 ? `+${digits.slice(2)}` : '';
}

export const phone = (number) => (dialable(number) ? `tel:${dialable(number)}` : '');

/** SMSTO: is the form both iPhone and Android cameras open with the message filled in. */
export const sms = ({ number, message }) => (dialable(number) ? `SMSTO:${dialable(number)}:${String(message ?? '').trim()}` : '');

export function email({ to, subject, body }) {
  const address = String(to ?? '').trim();
  if (!address) return '';
  const query = [['subject', subject], ['body', body]]
    .filter(([, v]) => String(v ?? '').trim())
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v).trim().replace(/\r?\n/g, '\r\n'))}`)
    .join('&');
  return `mailto:${encodeURIComponent(address).replace(/%40/g, '@').replace(/%2B/g, '+')}${query ? `?${query}` : ''}`;
}

/** wa.me wants the full international number in digits only. */
export function whatsapp({ number, message }) {
  const digits = dialable(number).replace(/\D/g, '');
  if (!digits) return '';
  const words = String(message ?? '').trim();
  return `https://wa.me/${digits}${words ? `?text=${encodeURIComponent(words)}` : ''}`;
}

/** A profile from "@name", "name" or a pasted link. */
function profile(value, site) {
  const typed = String(value ?? '').trim();
  if (!typed) return '';
  if (hasScheme(typed) || typed.toLowerCase().includes(`${site}/`)) return url(typed);
  const name = typed.replace(/^@/, '').replace(/\s+/g, '');
  return name && `https://www.${site}/${encodeURIComponent(name)}`;
}
export const instagram = (value) => profile(value, 'instagram.com');
export const facebook = (value) => profile(value, 'facebook.com');

/** A map search link: it opens on every phone, unlike geo: addresses. Takes a place, an address or "lat, lng". */
export function location(place) {
  const typed = String(place ?? '').trim();
  if (!typed) return '';
  if (hasScheme(typed)) return typed;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(typed)}`;
}

/** An iCalendar event in local time ("2027-03-01T18:30" from a date picker). Without a valid end it lasts an hour. */
export function event({ title, place, start, end }) {
  const name = String(title ?? '').trim();
  const valid = (v) => /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(String(v ?? ''));
  if (!name || !valid(start)) return '';
  const stamp = (v) => `${v.slice(0, 16).replace(/[-:]/g, '')}00`;
  const until = valid(end) && end > start ? end : new Date(Date.parse(`${start.slice(0, 16)}Z`) + 3_600_000).toISOString();
  const where = String(place ?? '').trim();
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `SUMMARY:${escapeVCard(name)}`,
    ...(where ? [`LOCATION:${escapeVCard(where)}`] : []),
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(until)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

/** Where a links page lives. Everything after the # stays on the phone: browsers never send it to the website. */
export const LINKS_PAGE = 'https://winkleqr.com/l/#';

/**
 * A links page: a title, a short note, a colour and up to eight links, all packed after the # of one address, so no
 * server keeps anything. Fields are joined with ~: `1~title~about~theme~site~value~caption~site~value~caption...`
 * Theme is a digit (THEMES) or six hex digits. Links without a value are left out; no title or no link gives ''.
 */
export function linksPage({ title, about, theme, links }) {
  const name = oneLine(title);
  const kept = (links ?? [])
    .map(({ site, value, caption }) => {
      const key = Object.hasOwn(SITES, site) ? site : 'web';
      return [key, linkValue(key, value), oneLine(caption)];
    })
    .filter(([, value]) => value)
    .slice(0, MAX_LINKS);
  if (!name || kept.length === 0) return '';
  const note = String(about ?? '').trim().replace(/\r\n?/g, '\n');
  return LINKS_PAGE + ['1', name, note, themeCode(theme), ...kept.flat()].map(linksField).join('~');
}

/** What a link stores: a username for sites that have one, a number, an address, or a link without https://. */
export function linkValue(site, value) {
  const typed = String(value ?? '').trim();
  if (!typed) return '';
  if (site === 'wa') return dialable(typed).replace(/\D/g, '');
  if (site === 'ph') return dialable(typed);
  if (site === 'em') return typed.replace(/\s+/g, '');
  if (!SITES[site]?.pattern || hasScheme(typed) || typed.includes('/')) return url(typed).replace(/^https:\/\//i, '');
  return typed.replace(/^@/, '').replace(/\s+/g, '');
}

function themeCode(theme) {
  if (Number.isInteger(theme) && theme >= 0 && theme < THEMES.length) return String(theme);
  const hex = /^#?([0-9a-f]{6})$/i.exec(String(theme ?? '').trim());
  return hex ? hex[1].toLowerCase() : '0';
}

const oneLine = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');

/** encodeURIComponent, with a space as +, ~ escaped (it separates fields) and @ : / , left readable. */
export const linksField = (value) =>
  encodeURIComponent(value).replace(/%20/g, '+').replace(/~/g, '%7E').replace(/%(40|3A|2F|2C)/g, (c) => decodeURIComponent(c));

/** One line saying what a phone does with the code, for the preview. */
export function describe(type, text) {
  const host = () => { try { return new URL(text).host.replace(/^www\./, ''); } catch { return 'your link'; } };
  switch (type) {
    case 'text': return 'Shows your text';
    case 'wifi': return 'Offers to join your Wi-Fi';
    case 'contact': return 'Offers to save your contact';
    case 'whatsapp': return 'Opens a WhatsApp chat with you';
    case 'instagram': return 'Opens your Instagram profile';
    case 'facebook': return 'Opens your Facebook page';
    case 'email': return 'Starts an email to you';
    case 'sms': return 'Starts a text message to you';
    case 'phone': return 'Offers to call you';
    case 'location': return 'Opens the place in Google Maps';
    case 'event': return 'Offers to add your event to the calendar';
    case 'review': return `Opens your review page on ${host()}`;
    case 'links': return 'Opens your links page';
    default: return `Opens ${host()}`;
  }
}

// --- helpers ------------------------------------------------------------------------------------

function wifiType(security) {
  switch (security) {
    case WifiSecurity.WPA3: return 'WPA3';
    case WifiSecurity.WEP: return 'WEP';
    case WifiSecurity.OPEN: return 'nopass';
    default: return 'WPA';
  }
}

/** Backslash-escapes \ ; , : " for the WIFI: format. */
export const escapeWifi = (value) => String(value).replace(/[\\;,:"]/g, (c) => `\\${c}`);

/** RFC 2426 text escaping; any line break becomes the two characters \n. */
export const escapeVCard = (value) =>
  String(value).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

const HIERARCHICAL_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;
const OPAQUE_SCHEME = /^(mailto|tel|sms|smsto|mms|mmsto|geo|market|magnet|bitcoin|matmsg|facetime|skype|whatsapp):/i;

/** True for scheme://... and common scheme-only forms; false for host:port such as localhost:3000. */
export const hasScheme = (value) => HIERARCHICAL_SCHEME.test(value) || OPAQUE_SCHEME.test(value);
