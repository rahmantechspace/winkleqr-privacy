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
export const escapeWifi = (value) => String(value).replace(/[\;,:"]/g, (c) => `\\${c}`);

/** RFC 2426 text escaping; any line break becomes the two characters \n. */
export const escapeVCard = (value) =>
  String(value).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

const HIERARCHICAL_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;
const OPAQUE_SCHEME = /^(mailto|tel|sms|smsto|mms|mmsto|geo|market|magnet|bitcoin|matmsg|facetime|skype|whatsapp):/i;

/** True for scheme://... and common scheme-only forms; false for host:port such as localhost:3000. */
export const hasScheme = (value) => HIERARCHICAL_SCHEME.test(value) || OPAQUE_SCHEME.test(value);
