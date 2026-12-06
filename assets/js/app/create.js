// Create panel: form -> payload text -> QR matrix -> live SVG preview, scan check, and downloads.
import { encodeText, QrCapacityError } from '../lib/qr/encoder.js?v=42222c7f7c';
import { toSvg, toPngBlob } from '../lib/qr/render.js?v=42222c7f7c';
import { createDetector, detectInImage } from '../lib/qr/detect.js?v=42222c7f7c';
import * as payload from '../lib/payload/encode.js?v=42222c7f7c';
import { scanability } from '../lib/color.js?v=42222c7f7c';
import { $, $$, announce, debounce, downloadBlob } from '../lib/dom.js?v=42222c7f7c';

/** Turns the visible form into the text that goes into the code. Empty string means "nothing to encode yet". */
function readPayload(form) {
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
    default:
      return payload.url(v('url'));
  }
}

function readStyle(form) {
  return {
    dark: form.elements.dark.value,
    light: form.elements.transparent.checked ? 'transparent' : form.elements.light.value,
    shape: form.elements.shape.value,
    eyes: form.elements.eyes.value,
  };
}

const FILE_NAMES = { url: 'link', text: 'text', wifi: 'wifi', contact: 'contact' };

// Other panels (the poster studio) follow the current code: each listener gets { qr, style, text, type } or null.
const listeners = new Set();
let latest = null;
export function onCodeChange(listener) {
  listeners.add(listener);
  listener(latest);
}
function publish(state) {
  latest = state;
  for (const listener of listeners) listener(state);
}

export function initCreate() {
  const panel = $('#panel-create');
  // Landing pages such as /wifi-qr-code-generator/ open on their type: <body data-qr-type="wifi">.
  const preset = $(`input[name="type"][value="${document.body.dataset.qrType}"]`, panel);
  if (preset) preset.checked = true;
  const form = { elements: {} };
  // Collect the controls by name; the panel is not a <form> so Enter never "submits" anything.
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
  const buttons = [$('#download-png'), $('#download-svg')];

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
    const colours = scanability(state.style.dark, state.style.light);
    if (colours.level === 'bad') return setCheck('bad', colours.message);

    const detector = await createDetector();
    if (!detector) return setCheck(colours.level, colours.message);
    setCheck('pending', 'Checking it scans…');
    try {
      // Flatten onto white so a transparent design is tested the way it would usually be printed.
      const blob = await toPngBlob(state.qr, { ...state.style, light: state.style.light === 'transparent' ? '#ffffff' : state.style.light }, 600);
      const found = await detectInImage(detector, blob);
      if (token !== checkToken) return;
      if (found?.rawValue === state.text) setCheck(colours.level === 'warn' ? 'warn' : 'good', colours.level === 'warn' ? `Scans, but: ${colours.message}` : 'Scans perfectly');
      else setCheck('bad', 'This design did not scan in a test read. Try darker colours or square dots.');
    } catch {
      if (token === checkToken) setCheck(colours.level, colours.message);
    }
  }

  function render() {
    showFields();
    const text = readPayload(form);
    const style = readStyle(form);
    error.hidden = true;

    if (!text) {
      current = null;
      preview.replaceChildren();
      meta.textContent = '';
      setCheck('pending', 'Fill in the form to make a code.');
      buttons.forEach((b) => { b.disabled = true; });
      publish(null);
      return;
    }
    try {
      const qr = encodeText(text, { ecc: form.elements.ecc.value });
      current = { qr, style, text };
      // toSvg only emits validated colours and numbers, so this markup is safe to insert.
      preview.innerHTML = toSvg(qr, style);
      preview.firstElementChild.setAttribute('role', 'img');
      preview.firstElementChild.setAttribute('aria-label', 'QR code preview');
      const bytes = new TextEncoder().encode(text).length;
      meta.textContent = `Version ${qr.version} · ${qr.size}×${qr.size} modules · level ${qr.ecc} · ${bytes} byte${bytes === 1 ? '' : 's'}`;
      buttons.forEach((b) => { b.disabled = false; });
      verify(current);
      publish({ ...current, type: form.elements.type.value });
    } catch (e) {
      current = null;
      preview.replaceChildren();
      meta.textContent = '';
      buttons.forEach((b) => { b.disabled = true; });
      setCheck('bad', 'Nothing to download yet.');
      publish(null);
      error.textContent = e instanceof QrCapacityError ? e.message : 'Something went wrong making this code.';
      error.hidden = false;
    }
  }

  const fileName = (ext) => `winkle-qr-${FILE_NAMES[form.elements.type.value] ?? 'code'}.${ext}`;

  $('#download-png').addEventListener('click', async () => {
    if (!current) return;
    const pixels = Number($('#png-size').value) || 1024;
    downloadBlob(await toPngBlob(current.qr, current.style, pixels), fileName('png'));
    announce('PNG saved');
  });
  $('#download-svg').addEventListener('click', () => {
    if (!current) return;
    downloadBlob(new Blob([toSvg(current.qr, current.style)], { type: 'image/svg+xml' }), fileName('svg'));
    announce('SVG saved');
  });

  const rerender = debounce(render, 90);
  panel.addEventListener('input', rerender);
  panel.addEventListener('change', rerender);
  render();
}
