// Builds the result card for a scanned code. Every value is set with textContent, and only http(s) links are
// ever made clickable, so a malicious code cannot inject markup or a javascript: URL.
import { parse } from '../lib/payload/parse.js';
import * as encode from '../lib/payload/encode.js';
import { formatName } from '../lib/qr/detect.js';
import { el, copyText, announce, downloadBlob } from '../lib/dom.js';

const SECURITY_NAMES = { WPA: 'WPA / WPA2', WPA3: 'WPA3', WEP: 'WEP', OPEN: 'None (open)' };

const copyButton = (label, value) =>
  el('button', {
    class: 'btn ghost small', type: 'button', text: label,
    onclick: async () => announce((await copyText(value)) ? 'Copied' : 'Could not copy'),
  });

const linkButton = (label, href, ghost = false) =>
  el('a', { class: `btn small${ghost ? ' ghost' : ''}`, href, text: label, rel: 'noopener noreferrer', target: '_blank' });

const details = (rows) =>
  el('dl', {}, rows.filter(([, v]) => v).map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]));

function body(p) {
  switch (p.type) {
    case 'url':
      return {
        title: 'Link',
        content: [
          el('div', { class: 'host', text: p.host }),
          el('p', { class: 'full-url', text: p.url }),
          el('p', { class: 'note', text: 'Check the domain above is the one you expect before opening.' }),
        ],
        actions: [linkButton('Open link', p.url), copyButton('Copy link', p.url)],
      };
    case 'wifi':
      return {
        title: 'Wi-Fi network',
        content: [
          details([['Network', p.ssid], ['Password', p.password], ['Security', SECURITY_NAMES[p.security]], ['Hidden', p.hidden ? 'Yes' : null]]),
          el('p', { class: 'note', text: 'Browsers cannot join Wi-Fi, so copy the password into your Wi-Fi settings.' }),
        ],
        actions: [p.password && copyButton('Copy password', p.password), copyButton('Copy network name', p.ssid)],
      };
    case 'contact': {
      const vcard = /^\s*BEGIN:VCARD/i.test(p.raw)
        ? p.raw
        : encode.contact({ name: p.name, phone: p.phones[0], email: p.emails[0] });
      return {
        title: p.name || 'Contact',
        content: [details([['Organisation', p.organization], ['Phone', p.phones.join(', ')], ['Email', p.emails.join(', ')]])],
        actions: [
          el('button', {
            class: 'btn small', type: 'button', text: 'Save contact (.vcf)',
            onclick: () => downloadBlob(new Blob([vcard], { type: 'text/vcard' }), 'contact.vcf'),
          }),
          p.phones[0] && linkButton('Call', `tel:${p.phones[0]}`, true),
          p.emails[0] && linkButton('Email', `mailto:${p.emails[0]}`, true),
        ],
      };
    }
    case 'phone':
      return { title: p.number, content: [], actions: [linkButton('Call', `tel:${p.number}`), copyButton('Copy number', p.number)] };
    case 'sms': {
      const href = `sms:${p.number}${p.message ? `?body=${encodeURIComponent(p.message)}` : ''}`;
      return {
        title: `Text message to ${p.number}`,
        content: [details([['Message', p.message]])],
        actions: [linkButton('Open messages', href), copyButton('Copy number', p.number)],
      };
    }
    case 'email': {
      const query = new URLSearchParams();
      if (p.subject) query.set('subject', p.subject);
      if (p.body) query.set('body', p.body);
      const q = query.toString().replace(/\+/g, '%20');
      return {
        title: p.address || 'Email',
        content: [details([['Subject', p.subject], ['Message', p.body]])],
        actions: [linkButton('Write email', `mailto:${encodeURIComponent(p.address)}${q ? `?${q}` : ''}`), p.address && copyButton('Copy address', p.address)],
      };
    }
    default:
      return { title: 'Text', content: [el('p', { class: 'note', text: p.raw })], actions: [copyButton('Copy text', p.raw)] };
  }
}

/** @param {HTMLElement} container @param {{rawValue: string, format: string}} code */
export function renderResult(container, code) {
  const isProduct = code.format !== 'qr_code' && /^\d+$/.test(code.rawValue);
  const p = isProduct ? { type: 'text', raw: code.rawValue } : parse(code.rawValue);
  const view = isProduct
    ? { title: code.rawValue, content: [el('p', { class: 'note', text: 'A product barcode. Search the number in your browser to look the product up.' })], actions: [copyButton('Copy number', code.rawValue)] }
    : body(p);

  container.replaceChildren(
    el('article', { class: 'result-card' },
      el('p', { class: 'kind' }, el('span', { class: 'tag', text: formatName(code.format) })),
      el('h2', { text: view.title }),
      view.content,
      el('div', { class: 'actions' }, view.actions),
      el('details', {}, el('summary', { text: 'Show raw data' }), el('pre', { text: code.rawValue })),
    ),
  );
  announce(`Found: ${view.title}`);
}
