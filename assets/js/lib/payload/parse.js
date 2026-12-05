// Raw scanned text -> what it means. A compact port of the Android app's PayloadParser.kt covering the
// formats the web result card acts on. It never throws: anything unrecognised is plain text.
//
// Returned shapes (all carry `raw`):
//   { type: 'url', url, host }            { type: 'wifi', ssid, password, security, hidden }
//   { type: 'contact', name, phones, emails, organization }
//   { type: 'phone', number }   { type: 'sms', number, message }   { type: 'email', address, subject, body }
//   { type: 'text' }

export function parse(raw) {
  try {
    return parseOrNull(String(raw ?? '')) ?? { type: 'text', raw };
  } catch {
    return { type: 'text', raw };
  }
}

/** Lower-cased host of an absolute http(s) URL, or null. Shown big on the result card to expose lookalikes. */
export function hostOfUrl(url) {
  const m = HTTP_URL.exec(String(url).trim());
  return m ? hostOf(m[2]).toLowerCase() || null : null;
}

function parseOrNull(raw) {
  const text = raw.trim();
  if (!text) return null;
  const starts = (prefix) => text.toLowerCase().startsWith(prefix);

  if (starts('wifi:')) return parseWifi(raw, text.slice(5));
  if (starts('begin:vcard')) return parseVCard(raw, text);
  if (starts('mecard:')) return parseMeCard(raw, text.slice(7));
  if (starts('smsto:')) return parseSms(raw, text.slice(6));
  if (starts('sms:')) return parseSms(raw, text.slice(4));
  if (starts('mailto:')) return parseMailto(raw, text.slice(7));
  if (starts('tel:')) return parsePhone(raw, text.slice(4).split(';')[0]);
  return parseUrl(raw, text) ?? parseBareEmail(raw, text);
}

// --- URL ----------------------------------------------------------------------------------------

const HTTP_URL = /^(https?):\/\/(\S+)$/i;
const WWW_URL = /^www\.[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#]\S*)?$/i;

function hostOf(afterScheme) {
  const authority = afterScheme.split(/[/?#]/)[0];
  const hostPort = authority.slice(authority.lastIndexOf('@') + 1);
  return hostPort.startsWith('[') ? hostPort.slice(0, hostPort.indexOf(']') + 1) : hostPort.split(':')[0];
}

function parseUrl(raw, text) {
  const m = HTTP_URL.exec(text);
  if (m) {
    const host = hostOf(m[2]);
    if (!host) return null;
    const url = `${m[1].toLowerCase()}://${m[2].replace(host, host.toLowerCase())}`;
    return { type: 'url', raw, url, host: host.toLowerCase() };
  }
  if (WWW_URL.test(text)) {
    const host = hostOf(text);
    return { type: 'url', raw, url: `https://${text.replace(host, host.toLowerCase())}`, host: host.toLowerCase() };
  }
  return null;
}

// --- KEY:value; formats (WIFI, MECARD) ----------------------------------------------------------

function fieldList(body) {
  const fields = [];
  for (const segment of splitUnescaped(body, ';')) {
    const colon = indexOfUnescaped(segment, ':');
    if (colon <= 0) continue;
    const key = segment.slice(0, colon).trim().toUpperCase();
    let value = segment.slice(colon + 1);
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"') && value[value.length - 2] !== '\\') {
      value = value.slice(1, -1);
    }
    if (key) fields.push([key, value.replace(/\\(.)/g, '$1')]);
  }
  return fields;
}

const firstOf = (fields, key) => fields.find(([k]) => k === key)?.[1];

function splitUnescaped(s, delimiter) {
  const parts = [];
  let current = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length) {
      current += s[i] + s[i + 1];
      i++;
    } else if (s[i] === delimiter) {
      parts.push(current);
      current = '';
    } else {
      current += s[i];
    }
  }
  parts.push(current);
  return parts;
}

function indexOfUnescaped(s, target) {
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === target) return i;
  }
  return -1;
}

function parseWifi(raw, body) {
  const fields = fieldList(body);
  const ssid = firstOf(fields, 'S');
  if (!ssid) return null;
  const password = firstOf(fields, 'P') || null;
  const type = (firstOf(fields, 'T') ?? '').trim().toUpperCase();
  let security;
  if (type === 'WEP') security = 'WEP';
  else if (type.startsWith('WPA3') || type === 'SAE') security = 'WPA3';
  else if (type.startsWith('WPA')) security = 'WPA';
  else if (type === 'NOPASS' || type === '') security = 'OPEN';
  else security = password ? 'WPA' : 'OPEN';
  const hidden = (firstOf(fields, 'H') ?? '').trim().toLowerCase() === 'true';
  return { type: 'wifi', raw, ssid, password: security === 'OPEN' ? null : password, security, hidden };
}

function parseMeCard(raw, body) {
  const fields = fieldList(body);
  const all = (key) => fields.filter(([k]) => k === key).map(([, v]) => v.trim()).filter(Boolean);
  const n = all('N')[0];
  let name = null;
  if (n) {
    const parts = n.split(',').map((p) => p.trim()).filter(Boolean);
    name = parts.length >= 2 ? [...parts.slice(1), parts[0]].join(' ') : parts[0] ?? null;
  }
  return { type: 'contact', raw, name, organization: all('ORG')[0] ?? null, phones: all('TEL'), emails: all('EMAIL') };
}

// --- vCard --------------------------------------------------------------------------------------

function parseVCard(raw, text) {
  // Unfold continuation lines (a leading space or tab continues the previous line).
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  let fn = null;
  let n = null;
  let organization = null;
  const phones = [];
  const emails = [];
  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).split(';')[0].split('.').pop().trim().toUpperCase();
    const value = line.slice(colon + 1);
    if (name === 'END') break;
    if (name === 'FN' && !fn) fn = vText(value).trim() || null;
    else if (name === 'N' && !n) {
      const c = splitUnescaped(value, ';').map((p) => vText(p).trim());
      n = [c[3], c[1], c[2], c[0], c[4]].filter(Boolean).join(' ') || null;
    } else if (name === 'ORG' && !organization) organization = splitUnescaped(value, ';').map(vText).filter(Boolean).join(', ') || null;
    else if (name === 'TEL') pushIf(phones, vText(value).trim().replace(/^tel:/i, '').trim());
    else if (name === 'EMAIL') pushIf(emails, vText(value).trim().replace(/^mailto:/i, '').trim());
  }
  return { type: 'contact', raw, name: fn ?? n, organization, phones, emails };
}

const vText = (s) => s.replace(/\\([nN]|.)/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
const pushIf = (list, value) => value && list.push(value);

// --- sms / mailto / tel / bare email ------------------------------------------------------------

/** RFC 3986 percent-decoding. "+" is left alone: it is a literal plus in tel:, sms: and mailto: URIs. */
function percentDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function queryParams(query) {
  const out = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = percentDecode(eq < 0 ? pair : pair.slice(0, eq)).toLowerCase();
    if (!(key in out)) out[key] = eq < 0 ? '' : percentDecode(pair.slice(eq + 1));
  }
  return out;
}

function parseSms(raw, rest) {
  const query = rest.indexOf('?');
  const colon = rest.indexOf(':');
  let number;
  let message = null;
  if (query >= 0 && (colon < 0 || query < colon)) {
    number = percentDecode(rest.slice(0, query));
    message = queryParams(rest.slice(query + 1)).body ?? null;
  } else if (colon >= 0) {
    number = rest.slice(0, colon);
    message = rest.slice(colon + 1);
  } else {
    number = percentDecode(rest);
  }
  return { type: 'sms', raw, number: number.trim(), message: message?.trim() ? message : null };
}

function parseMailto(raw, rest) {
  const q = rest.indexOf('?');
  const params = q >= 0 ? queryParams(rest.slice(q + 1)) : {};
  const address = percentDecode(q >= 0 ? rest.slice(0, q) : rest).trim() || (params.to ?? '').trim();
  return { type: 'email', raw, address, subject: params.subject || null, body: params.body || null };
}

function parsePhone(raw, rest) {
  const number = percentDecode(rest).trim();
  return /\d/.test(number) ? { type: 'phone', raw, number } : null;
}

const BARE_EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

function parseBareEmail(raw, text) {
  return BARE_EMAIL.test(text) ? { type: 'email', raw, address: text, subject: null, body: null } : null;
}
