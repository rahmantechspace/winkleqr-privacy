// The looks in the studio: "Just the code" or a poster. A poster puts the code on a printable design with the visitor's own words, checks that it still
// scans, and downloads it as a print-ready PDF (A4 down to a card or a counter sticker) or a PNG for a phone or
// print. All on the device.
import { encodeText } from '../lib/qr/encoder.js?v=2f1216a800';
import { toFramedSvg } from '../lib/qr/frame.js?v=2f1216a800';
import { createDetector, detectInImage } from '../lib/qr/detect.js?v=2f1216a800';
import { DESIGNS, PAPER, pageFor, renderPoster } from '../lib/poster/designs.js?v=2f1216a800';
import { canvasToBlob, svgToCanvas } from '../lib/raster.js?v=2f1216a800';
import { jpegToPdf } from '../lib/pdf.js?v=2f1216a800';
import { onCodeChange } from './create.js?v=2f1216a800';
import { $, el, announce, debounce, downloadBlob } from '../lib/dom.js?v=2f1216a800';

const PRINT_PIXELS = 3300; // long side: about 300 dpi across an A4 page
const PHONE_WIDTH = 1080; // a phone screen's width in pixels
const DPI = 300;
const CHECK_PIXELS = 900;
const SAMPLE_STYLE = { shape: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded' };
// Pages open on the design that suits them: <body data-qr-type="wifi"> starts on the Wi-Fi poster.
// Choosing a type brings its poster to the front of the list too.
const DESIGN_FOR_TYPE = { wifi: 'wifi', contact: 'business', instagram: 'follow', facebook: 'follow', event: 'party', review: 'review', links: 'follow' };

const rasterise = (svg, design, longSide) =>
  svgToCanvas(svg, (design.width * longSide) / Math.max(design.width, design.height), '#ffffff');

/** @param {{onLook: (mode: 'code' | 'poster') => void}} options */
export function initPoster({ onLook }) {
  const grid = $('#poster-designs');
  if (!grid) return { showPoster() {} };
  const swatches = $('#poster-themes');
  const fields = $('#poster-fields');
  const preview = $('#poster-preview');
  const check = $('#poster-check');
  const size = $('#poster-size');
  const download = $('#poster-download');

  const sample = encodeText('https://winkleqr.com', { ecc: 'Q' });
  const words = new Map(DESIGNS.map((d) => [d.id, {}])); // what the visitor typed, per design
  const themes = new Map(DESIGNS.map((d) => [d.id, 0])); // chosen colour theme, per design
  const suggested = () => DESIGNS.find((d) => d.id === DESIGN_FOR_TYPE[type]) ?? DESIGNS[0];
  let type = document.body.dataset.qrType;
  let design = null; // null: just the code, no poster
  let code = null; // { qr, style, text } from create.js
  let checkToken = 0;

  const styleOf = () => code?.style ?? SAMPLE_STYLE;
  const svgFor = (d) => renderPoster(d, code?.qr ?? sample, styleOf(), words.get(d.id), themes.get(d.id));

  function setCheck(level, message) {
    check.dataset.level = level;
    check.textContent = message;
  }

  // ---- design picker: each thumbnail shows the visitor's own code ----
  const tiles = [null, ...DESIGNS].map((d) => {
    const name = d ? d.name : 'Just the code';
    const tile = el('button', { type: 'button', class: d ? 'design' : 'design plain', 'aria-pressed': String(d === design), 'aria-label': name, onclick: () => choose(d) },
      el('span', { class: 'thumb', 'aria-hidden': 'true' }), el('span', { class: 'name', text: name }));
    grid.append(tile);
    return { design: d, tile };
  });

  function drawThumbs() {
    // renderPoster escapes every typed value and toSvg emits only validated values, so both are safe to insert.
    for (const { design: d, tile } of tiles) {
      tile.firstElementChild.innerHTML = d ? svgFor(d) : toFramedSvg(code?.qr ?? sample, code?.style ?? SAMPLE_STYLE);
    }
  }

  /** The plain code first, then the poster that suits the type, then the rest. */
  function orderTiles() {
    const first = suggested();
    const rank = (d) => (d === null ? 0 : d === first ? 1 : 2);
    grid.append(...[...tiles].sort((a, b) => rank(a.design) - rank(b.design)).map((t) => t.tile));
  }

  // A calm first screen: one row of looks, and the rest a tap away.
  const more = $('#more-looks');
  function showAll(open) {
    grid.classList.toggle('few', !open);
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Show fewer' : `Show all ${DESIGNS.length} posters`;
  }
  more.addEventListener('click', () => showAll(grid.classList.contains('few')));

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
    onLook(d ? 'poster' : 'code');
    if (!d) return;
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
      const found = await detectInImage(detector, await canvasToBlob(canvas, 'image/png'));
      if (token !== checkToken) return;
      if (found?.rawValue === code.text) setCheck('good', 'Poster scans perfectly');
      else setCheck('bad', 'This poster did not scan in a test read. Try a darker code colour or square dots.');
    } catch {
      if (token === checkToken) setCheck('good', 'Ready to print');
    }
  }

  function draw() {
    if (!design) return;
    preview.innerHTML = svgFor(design);
    preview.firstElementChild.setAttribute('role', 'img');
    preview.firstElementChild.setAttribute('aria-label', `${design.name} poster preview`);
    download.disabled = !code;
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

  onCodeChange((state, newType) => {
    code = state;
    if (newType && newType !== type) {
      type = newType;
      orderTiles();
    }
    draw();
    redrawThumbs();
  });

  const fileName = (ext) => `winkle-qr-poster-${design.id}-${size.value}.${ext}`;
  const isImage = () => !(size.value in PAPER);
  const labelButton = () => { download.textContent = isImage() ? 'Download PNG' : 'Download PDF'; };
  size.addEventListener('change', labelButton);

  download.addEventListener('click', async () => {
    if (!code || !design) return;
    const svg = svgFor(design);
    if (isImage()) {
      const longSide = size.value === 'phone'
        ? Math.round((PHONE_WIDTH * Math.max(design.width, design.height)) / design.width)
        : PRINT_PIXELS;
      downloadBlob(await canvasToBlob(await rasterise(svg, design, longSide), 'image/png'), fileName('png'));
      return announce('Poster image saved');
    }
    const page = pageFor(design, PAPER[size.value]);
    // Enough pixels for 300 dpi at the printed size, so a sticker stays small and an A4 poster stays sharp.
    const printedLongSide = Math.max(page.width, page.height) - page.margin * 2;
    const pixels = Math.min(PRINT_PIXELS, Math.max(900, Math.round((printedLongSide / 72) * DPI)));
    const canvas = await rasterise(svg, design, pixels);
    const jpeg = new Uint8Array(await (await canvasToBlob(canvas, 'image/jpeg', 0.95)).arrayBuffer());
    downloadBlob(new Blob([jpegToPdf(jpeg, canvas.width, canvas.height, page, page.margin)], { type: 'application/pdf' }), fileName('pdf'));
    announce(`Poster PDF saved (${page.name})`);
  });

  labelButton();
  orderTiles();
  showAll(false);
  drawThumbs();
  choose(null);
  return { showPoster: () => { if (!design) choose(suggested()); } };
}
