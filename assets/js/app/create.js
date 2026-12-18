// Create panel: form -> payload text -> QR matrix -> live SVG preview, scan check, and downloads.
import { encodeText, QrCapacityError } from '../lib/qr/encoder.js?v=2f1216a800';
import { toFramedSvg } from '../lib/qr/frame.js?v=2f1216a800';
import { errorCorrectionFor, inksOf, tooDense } from '../lib/qr/styles.js?v=2f1216a800';
import { canvasToBlob, svgToCanvas } from '../lib/raster.js?v=2f1216a800';
import { createDetector, detectInImage } from '../lib/qr/detect.js?v=2f1216a800';
import * as payload from '../lib/payload/encode.js?v=2f1216a800';
import { scanability } from '../lib/color.js?v=2f1216a800';
import { $, $$, announce, debounce, downloadBlob } from '../lib/dom.js?v=2f1216a800';
import { initLinksEditor, readLinksPage } from './links-editor.js?v=2f1216a800';

/** WhatsApp links only work with the full international number, so 098765... would open nothing. */
const needsCountryCode = (number) => payload.dialable(number).startsWith('0');

/** Turns the visible form into the text that goes into the code. Empty string means "nothing to encode yet". */
function readPayload(form, panel) {
  const v = (name) => form.elements[name].value;
  switch (form.elements.type.value) {
    case 'text':
      return payload.text(v('text'));
    case 'wifi':
      return v('ssid').trim()
        ? payload.wifi({ ssid: v('ssid'), password: v('password'), security: v('security'), hidden: form.elements.hidden.checked })
        : '';
    case 'contact':
      return [v('name'), v('phone'), v('email')].some((x) => x.trim())
        ? payload.contact({ name: v('name'), phone: v('phone'), email: v('email') })
        : '';
    case 'whatsapp':
      if (needsCountryCode(v('waPhone'))) return '';
      return payload.whatsapp({ number: v('waPhone'), message: v('waText') });
    case 'instagram':
      return payload.instagram(v('igName'));
    case 'facebook':
      return payload.facebook(v('fbName'));
    case 'email':
      return payload.email({ to: v('mailTo'), subject: v('mailSubject'), body: v('mailBody') });
    case 'sms':
      return payload.sms({ number: v('smsPhone'), message: v('smsText') });
    case 'phone':
      return payload.phone(v('telPhone'));
    case 'location':
      return payload.location(v('place'));
    case 'event':
      return payload.event({ title: v('evTitle'), place: v('evPlace'), start: v('evStart'), end: v('evEnd') });
    case 'review':
      return payload.url(v('reviewUrl'));
    case 'links':
      return readLinksPage(panel);
    default:
      return payload.url(v('url'));
  }
}

/** Encodes the text with the error correction the style needs. Text too long to also carry a logo goes without it. */
function encodeStyled(text, style, asked) {
  try {
    return { qr: encodeText(text, { ecc: errorCorrectionFor(style, asked) }), style };
  } catch (e) {
    if (!(e instanceof QrCapacityError)) throw e;
    const plain = { ...style, logo: null };
    try {
      return { qr: encodeText(text, { ecc: errorCorrectionFor(plain, asked) }), style: plain, logoDropped: Boolean(style.logo) };
    } catch {
      return { qr: encodeText(text, { ecc: asked }), style: plain, logoDropped: Boolean(style.logo) };
    }
  }
}

// Other panels (the poster studio) follow the current code: each listener gets { qr, style, text } or null, and the type.
const listeners = new Set();
let latest = [null];
export function onCodeChange(listener) {
  listeners.add(listener);
  listener(...latest);
}
function publish(state, type) {
  latest = [state, type];
  for (const listener of listeners) listener(state, type);
}

/** @param {ReturnType<import('./style-panel.js?v=2f1216a800').initStylePanel>} stylePanel */
export function initCreate(stylePanel) {
  const panel = $('#panel-create');
  // Landing pages such as /wifi-qr-code-generator/ open on their type: <body data-qr-type="wifi">; links to the
  // home page can ask for one with ?type=links.
  const asked = new URLSearchParams(location.search).get('type') ?? document.body.dataset.qrType;
  const preset = /^\w+$/.test(asked ?? '') && $(`input[name="type"][value="${asked}"]`, panel);
  if (preset) preset.checked = true;
  const form = { elements: {} };
  // Collect the controls by name; the panel is not a <form> so Enter never "submits" anything.
  initLinksEditor(panel);
  for (const control of $$('input, select, textarea', panel)) {
    if (!control.name) continue;
    if (control.type === 'radio') {
      form.elements[control.name] ??= { get value() { return $(`input[name="${control.name}"]:checked`, panel).value; } };
    } else {
      form.elements[control.name] = control;
    }
  }

  const preview = $('#preview');
  const meta = $('#qr-meta');
  const error = $('#qr-error');
  const check = $('#scan-check');
  const outcome = $('#qr-outcome');
  const copy = $('#copy-png');
  const buttons = [$('#download-png'), $('#download-svg'), copy];

  let current = null; // { qr, style, text }
  let checkToken = 0;

  function showFields() {
    const type = form.elements.type.value;
    for (const group of $$('[data-fields]', panel)) group.hidden = group.dataset.fields !== type;
    const wifi = form.elements.security.value === 'OPEN';
    form.elements.password.disabled = wifi;
  }

  function setCheck(level, message) {
    check.dataset.level = level;
    check.textContent = message;
  }

  async function verify(state) {
    // Like the Android app, read our own design back with a real decoder before anyone prints it.
    const token = ++checkToken;
    const colours = scanability(inksOf(state.style), state.style.light);
    if (colours.level === 'bad') return setCheck('bad', colours.message);

    const detector = await createDetector();
    if (!detector) {
      return tooDense(state.qr.size, state.style)
        ? setCheck('warn', 'Long text, a logo and separate dots may not scan. Try rounded dots or no logo.')
        : setCheck(colours.level, colours.message);
    }
    setCheck('pending', 'Checking it scans…');
    try {
      // Flatten onto white so a transparent design is tested the way it would usually be printed.
      const blob = await canvasToBlob(await svgToCanvas(state.svg, 600, '#ffffff'));
      const found = await detectInImage(detector, blob);
      if (token !== checkToken) return;
      if (found?.rawValue === state.text) setCheck(colours.level === 'warn' ? 'warn' : 'good', colours.level === 'warn' ? `Scans, but: ${colours.message}` : 'Scans perfectly');
      else setCheck('bad', 'This design did not scan in a test read. Try darker colours, square dots or no logo.');
    } catch {
      if (token === checkToken) setCheck(colours.level, colours.message);
    }
  }

  function render() {
    showFields();
    const text = readPayload(form, panel);
    const type = form.elements.type.value;
    error.hidden = true;

    if (!text) {
      current = null;
      // A faded sample shows where the code will appear, in the chosen style.
      preview.innerHTML = toFramedSvg(encodeText('winkleqr.com'), { ...stylePanel.read(), logo: null });
      preview.firstElementChild.setAttribute('aria-hidden', 'true');
      preview.dataset.empty = 'true';
      meta.textContent = '';
      outcome.hidden = true;
      if (type === 'whatsapp' && needsCountryCode(form.elements.waPhone.value)) {
        setCheck('warn', 'Start the number with its country code, such as +91, without the first 0.');
      } else {
        setCheck('pending', 'Fill in the form to make a code.');
      }
      buttons.forEach((b) => { b.disabled = true; });
      publish(null, type);
      return;
    }
    try {
      const made = encodeStyled(text, stylePanel.read(), form.elements.ecc.value);
      const { qr, style } = made;
      const svg = toFramedSvg(qr, style);
      current = { qr, style, text, svg };
      stylePanel.note(made.logoDropped ? 'This text is too long to also carry a logo, so it was left out.' : 'Your picture stays on this device.');
      // toFramedSvg only emits validated colours and numbers and escaped text, so this markup is safe to insert.
      preview.innerHTML = svg;
      preview.dataset.empty = 'false';
      preview.dataset.transparent = String(style.light === 'transparent');
      preview.dataset.framed = String(style.frame !== 'none');
      preview.firstElementChild.setAttribute('role', 'img');
      preview.firstElementChild.setAttribute('aria-label', 'QR code preview');
      const bytes = new TextEncoder().encode(text).length;
      meta.textContent = `Version ${qr.version} · ${qr.size}×${qr.size} modules · level ${qr.ecc} · ${bytes} byte${bytes === 1 ? '' : 's'}`;
      buttons.forEach((b) => { b.disabled = false; });
      outcome.textContent = `When scanned: ${payload.describe(type, text).replace(/^./, (c) => c.toLowerCase())}`;
      outcome.hidden = false;
      verify(current);
      publish(current, type);
    } catch (e) {
      current = null;
      preview.replaceChildren();
      meta.textContent = '';
      outcome.hidden = true;
      buttons.forEach((b) => { b.disabled = true; });
      setCheck('bad', 'Nothing to download yet.');
      publish(null, type);
      error.textContent = e instanceof QrCapacityError ? e.message : 'Something went wrong making this code.';
      error.hidden = false;
    }
  }

  const fileName = (ext) => `winkle-qr-${({ url: 'link', links: 'links-page' })[form.elements.type.value] ?? form.elements.type.value}.${ext}`;

  const toPng = async (svg) => canvasToBlob(await svgToCanvas(svg, Number($('#png-size').value) || 1024));

  $('#download-png').addEventListener('click', async () => {
    if (!current) return;
    downloadBlob(await toPng(current.svg), fileName('png'));
    announce('PNG saved');
  });
  $('#download-svg').addEventListener('click', () => {
    if (!current) return;
    downloadBlob(new Blob([current.svg], { type: 'image/svg+xml' }), fileName('svg'));
    announce('SVG saved');
  });

  // Copying an image needs a newer browser; elsewhere the button stays hidden.
  copy.hidden = !(globalThis.ClipboardItem && navigator.clipboard?.write);
  copy.addEventListener('click', async () => {
    if (!current) return;
    try {
      // Safari wants the promise itself, not its result, to accept this as a reaction to the click.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(current.svg) })]);
      announce('Copied. Paste it anywhere');
    } catch {
      announce('This browser would not copy it. Use Download instead');
    }
  });

  const rerender = debounce(render, 90);
  panel.addEventListener('input', rerender);
  panel.addEventListener('change', rerender);
  render();
}
