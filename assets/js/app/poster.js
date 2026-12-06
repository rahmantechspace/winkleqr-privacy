// Poster studio: puts the code from the Create panel on a printable design, with the visitor's own words, checks
// that it still scans, and downloads it as a print-ready PDF (A4, US Letter or A5) or a PNG. All on the device.
import { encodeText } from '../lib/qr/encoder.js?v=2853330039';
import { createDetector, detectInImage } from '../lib/qr/detect.js?v=2853330039';
import { DESIGNS, PAPER, renderPoster } from '../lib/poster/designs.js?v=2853330039';
import { jpegToPdf } from '../lib/pdf.js?v=2853330039';
import { onCodeChange } from './create.js?v=2853330039';
import { $, el, announce, debounce, downloadBlob } from '../lib/dom.js?v=2853330039';

const PRINT_PIXELS = 3300; // long side: about 300 dpi across an A4 page
const CHECK_PIXELS = 900;
// Pages open on the design that suits them: <body data-qr-type="wifi"> starts on the Wi-Fi poster.
const DESIGN_FOR_TYPE = { wifi: 'wifi', contact: 'business' };

/** Draws an SVG document onto a new canvas, on white. Data URLs need no extra CSP allowance (img-src data:). */
async function rasterise(svg, design, longSide) {
  const scale = longSide / Math.max(design.width, design.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(design.width * scale);
  canvas.height = Math.round(design.height * scale);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const toBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the poster'))), type, quality));

export function initPoster() {
  const root = $('#poster-studio');
  if (!root) return;
  const grid = $('#poster-designs', root);
  const swatches = $('#poster-themes', root);
  const fields = $('#poster-fields', root);
  const preview = $('#poster-preview', root);
  const check = $('#poster-check', root);
  const paper = $('#poster-paper', root);
  const buttons = [$('#poster-pdf', root), $('#poster-png', root)];

  const sample = encodeText('https://winkleqr.com', { ecc: 'Q' });
  const words = new Map(DESIGNS.map((d) => [d.id, {}])); // what the visitor typed, per design
  const themes = new Map(DESIGNS.map((d) => [d.id, 0])); // chosen colour theme, per design
  let design = DESIGNS.find((d) => d.id === DESIGN_FOR_TYPE[document.body.dataset.qrType]) ?? DESIGNS[0];
  let code = null; // { qr, style, text } from the Create panel
  let checkToken = 0;

  const styleOf = () => (code ? { dark: code.style.dark, shape: code.style.shape, eyes: code.style.eyes } : { shape: 'rounded', eyes: 'rounded' });
  const svgFor = (d) => renderPoster(d, code?.qr ?? sample, styleOf(), words.get(d.id), themes.get(d.id));

  function setCheck(level, message) {
    check.dataset.level = level;
    check.textContent = message;
  }

  // ---- design picker: each thumbnail shows the visitor's own code ----
  const tiles = DESIGNS.map((d) => {
    const tile = el('button', { type: 'button', class: 'design', 'aria-pressed': String(d === design), onclick: () => choose(d) },
      el('span', { class: 'thumb' }), el('span', { class: 'name', text: d.name }));
    grid.append(tile);
    return { design: d, tile };
  });

  function drawThumbs() {
    // renderPoster escapes every typed value and emits only its own markup, so it is safe to insert.
    for (const { design: d, tile } of tiles) tile.firstElementChild.innerHTML = svgFor(d);
  }

  function buildFields() {
    const typed = words.get(design.id);
    fields.replaceChildren(
      ...design.fields.map((f) =>
        el('label', { class: 'field' }, f.label,
          el('input', { type: 'text', maxlength: f.max, value: typed[f.key] ?? f.value, 'data-key': f.key, autocomplete: 'off' }))),
    );
  }

  function buildSwatches() {
    swatches.replaceChildren(
      ...design.themes.map((theme, i) => {
        const colours = Object.values(theme).filter((v) => typeof v === 'string' && v.startsWith('#')).slice(0, 3);
        return el('button', {
          type: 'button', class: 'swatch', 'aria-pressed': String(themes.get(design.id) === i), title: theme.name,
          onclick: () => { themes.set(design.id, i); buildSwatches(); draw(); redrawThumbs(); },
        }, el('span', { class: 'chips' }, colours.map((colour) => el('i', { 'data-colour': colour }))), theme.name);
      }),
    );
    // Colours go in through the CSSOM (allowed by the CSP), never as style attributes.
    for (const chip of swatches.querySelectorAll('[data-colour]')) chip.style.background = chip.dataset.colour;
  }

  function choose(d) {
    design = d;
    for (const { design: td, tile } of tiles) tile.setAttribute('aria-pressed', String(td === d));
    buildSwatches();
    buildFields();
    draw();
  }

  async function verify() {
    const token = ++checkToken;
    if (!code) return setCheck('pending', 'Make a code above and it appears on the poster.');
    const detector = await createDetector();
    if (!detector) return setCheck('good', 'Ready to print');
    setCheck('pending', 'Checking the poster scans…');
    try {
      const canvas = await rasterise(svgFor(design), design, CHECK_PIXELS);
      const found = await detectInImage(detector, await toBlob(canvas, 'image/png'));
      if (token !== checkToken) return;
      if (found?.rawValue === code.text) setCheck('good', 'Poster scans perfectly');
      else setCheck('bad', 'This poster did not scan in a test read. Try a darker code colour or square dots.');
    } catch {
      if (token === checkToken) setCheck('good', 'Ready to print');
    }
  }

  function draw() {
    preview.innerHTML = svgFor(design);
    preview.firstElementChild.setAttribute('role', 'img');
    preview.firstElementChild.setAttribute('aria-label', `${design.name} poster preview`);
    buttons.forEach((b) => { b.disabled = !code; });
    verify();
  }

  const redrawThumbs = debounce(drawThumbs, 200);
  fields.addEventListener('input', debounce((event) => {
    const key = event.target.dataset.key;
    if (!key) return;
    words.get(design.id)[key] = event.target.value;
    draw();
    redrawThumbs();
  }, 90));

  onCodeChange((state) => {
    code = state;
    draw();
    redrawThumbs();
  });

  const fileName = (ext) => `winkle-qr-poster-${design.id}.${ext}`;

  $('#poster-png', root).addEventListener('click', async () => {
    if (!code) return;
    const canvas = await rasterise(svgFor(design), design, PRINT_PIXELS);
    downloadBlob(await toBlob(canvas, 'image/png'), fileName('png'));
    announce('Poster PNG saved');
  });

  $('#poster-pdf', root).addEventListener('click', async () => {
    if (!code) return;
    const canvas = await rasterise(svgFor(design), design, PRINT_PIXELS);
    const jpeg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.95)).arrayBuffer());
    const page = PAPER[paper.value] ?? PAPER.a4;
    downloadBlob(new Blob([jpegToPdf(jpeg, canvas.width, canvas.height, page)], { type: 'application/pdf' }), fileName('pdf'));
    announce(`Poster PDF saved (${page.name})`);
  });

  buildSwatches();
  buildFields();
  drawThumbs();
  draw();
}
