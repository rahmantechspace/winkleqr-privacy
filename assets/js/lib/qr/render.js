// Draws an encoded QR symbol (from encoder.js) as SVG markup: the dots, the three corner "eyes", gradients and a logo.
// A port of the apps' StyledQrRenderer, so a style looks the same on the web and on a phone. frame.js adds the frame.
// Pure strings with no DOM access, so all of it is unit tested in Node. Only validated values reach the markup.
import { iconNames, iconShapes } from '../icons.js?v=160487096b';

export const Shapes = Object.freeze(['square', 'rounded', 'dots', 'diamond']);
export const EyeShapes = Object.freeze(['square', 'rounded', 'circle', 'leaf']);
export const Fills = Object.freeze(['solid', 'linear', 'radial']);
export const Plates = Object.freeze(['rounded', 'circle', 'badge']);

const EYE = 7;
/** A logo covers at most this share of the code's width (about 4.8% of its area), as in the apps. */
const LOGO_FRACTION = 0.22;

export const DEFAULT_STYLE = Object.freeze({
  margin: 4, // quiet zone in modules; the spec asks for 4
  dark: '#000000',
  dark2: '#000000', // the gradient's other end
  fill: 'solid',
  eyeColour: null, // null: same as the dots
  light: '#ffffff', // or 'transparent'
  shape: 'square',
  eyeFrame: 'square',
  eyeBall: 'square',
  logo: null, // an icon name, or a PNG data URL
  plate: 'rounded',
});

/**
 * @param {{size: number, modules: Uint8Array[]}} qr
 * @param {Partial<typeof DEFAULT_STYLE>} [style]
 * @returns {string} A standalone SVG document. Its viewBox is in module units, so it scales without blurring.
 */
export function toSvg(qr, style = {}) {
  const s = normaliseStyle(style);
  const full = qr.size + s.margin * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}">${panelMarkup(qr, s)}</svg>`;
}

/** Every unknown or unsafe value falls back to its default, so a style can never inject markup. */
export function normaliseStyle(style) {
  const s = { ...DEFAULT_STYLE, ...style };
  const oneOf = (key, list) => { if (!list.includes(s[key])) s[key] = DEFAULT_STYLE[key]; };
  oneOf('shape', Shapes);
  oneOf('eyeFrame', EyeShapes);
  oneOf('eyeBall', EyeShapes);
  oneOf('fill', Fills);
  oneOf('plate', Plates);
  if (!Number.isInteger(s.margin) || s.margin < 0 || s.margin > 16) s.margin = DEFAULT_STYLE.margin;
  for (const key of ['dark', 'dark2', 'eyeColour']) if (!isHex(s[key])) s[key] = DEFAULT_STYLE[key];
  if (s.light !== 'transparent' && !isHex(s.light)) s.light = DEFAULT_STYLE.light;
  if (!isLogo(s.logo)) s.logo = null;
  return s;
}

export const isHex = (value) => /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value));
export const isPicture = (value) => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(String(value));
const isLogo = (value) => iconNames.includes(value) || isPicture(value);

let gradients = 0; // several codes share a page, and gradient ids must not clash

/** The code on its background, quiet zone included, without the <svg> around it. `s` must be normalised. */
export function panelMarkup(qr, s, radius = 0) {
  const { size } = qr;
  const m = s.margin;
  const full = size + m * 2;
  const logo = logoArea(size, s);
  const isDot = (x, y) =>
    x >= 0 && y >= 0 && x < size && y < size && Boolean(qr.modules[y][x]) && !inEye(x, y, size) && !inLogo(x, y, logo);

  let defs = '';
  let ink = s.dark;
  if (s.fill !== 'solid') {
    const id = `wq-fill-${++gradients}`;
    const stops = `<stop stop-color="${s.dark}"/><stop offset="1" stop-color="${s.dark2}"/>`;
    const c = m + size / 2;
    defs = s.fill === 'linear'
      ? `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${m}" y1="${m}" x2="${m + size}" y2="${m + size}">${stops}</linearGradient></defs>`
      : `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${c}" cy="${c}" r="${fmt((size / 2) * Math.SQRT2)}">${stops}</radialGradient></defs>`;
    ink = `url(#${id})`;
  }
  const eyeInk = s.eyeColour ?? ink;
  const background = s.light === 'transparent' ? '' : `<rect width="${fmt(full)}" height="${fmt(full)}"${radius ? ` rx="${fmt(radius)}"` : ''} fill="${s.light}"/>`;
  const crisp = s.shape === 'square' ? ' shape-rendering="crispEdges"' : '';
  const eyes = [[0, 0], [size - EYE, 0], [0, size - EYE]]
    .map(([x, y], i) => eyePath(x + m, y + m, s.eyeFrame, s.eyeBall, i)).join('');
  return (
    `${defs}${background}<path fill="${ink}"${crisp} d="${dotsPath(size, isDot, s.shape, m)}"/>` +
    `<path fill="${eyeInk}" fill-rule="evenodd" d="${eyes}"/>${logo ? logoMarkup(logo, s, m, s.eyeColour ?? s.dark) : ''}`
  );
}

/** True for modules that belong to one of the three 7x7 finder patterns. */
const inEye = (x, y, size) => (x < EYE && y < EYE) || (x >= size - EYE && y < EYE) || (x < EYE && y >= size - EYE);

// --- dots ------------------------------------------------------------------------------------

/** One path for every module `isDot` accepts, so neighbours merge without hairline seams. */
export function dotsPath(size, isDot, shape, offset = 0) {
  const parts = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isDot(x, y)) continue;
      const px = x + offset;
      const py = y + offset;
      if (shape === 'dots') {
        parts.push(circle(px + 0.5, py + 0.5, 0.46));
      } else if (shape === 'diamond') {
        // Slightly oversized so diagonal neighbours touch and the centre of each module is solidly inked.
        parts.push(`M${fmt(px + 0.5)} ${fmt(py - 0.06)}l.56 .56l-.56 .56l-.56 -.56z`);
      } else if (shape === 'rounded') {
        // Round only the corners with no neighbour on either side, so runs of modules read as smooth shapes.
        const [up, down, left, right] = [isDot(x, y - 1), isDot(x, y + 1), isDot(x - 1, y), isDot(x + 1, y)];
        const r = (a, b) => (a || b ? 0 : 0.5);
        parts.push(roundedRect(px, py, 1, 1, [r(up, left), r(up, right), r(down, right), r(down, left)]));
      } else {
        // Merge horizontal runs into one rectangle: smaller files.
        let run = 1;
        while (isDot(x + run, y)) run++;
        parts.push(`M${px} ${py}h${run}v1h${-run}z`);
        x += run - 1;
      }
    }
  }
  return parts.join('');
}

// --- corner eyes -----------------------------------------------------------------------------

/** A leaf rounds the two corners on the diagonal through the code's own corner. */
const leaf = (index, r) => (index === 0 ? [r, 0, r, 0] : [0, r, 0, r]);

/** One finder pattern at x, y: a 7x7 ring and its 3x3 centre. Draw with the even-odd rule. */
export function eyePath(x, y, frame, ball, index = 0) {
  return eyeFramePath(x, y, frame, index) + eyeBallPath(x + 2, y + 2, ball, index);
}

export function eyeFramePath(x, y, frame, index = 0) {
  switch (frame) {
    case 'rounded': return roundedRect(x, y, 7, 7, 2.2) + roundedRect(x + 1, y + 1, 5, 5, 1.3);
    case 'circle': return circle(x + 3.5, y + 3.5, 3.5) + circle(x + 3.5, y + 3.5, 2.5);
    case 'leaf': return roundedRect(x, y, 7, 7, leaf(index, 3.2)) + roundedRect(x + 1, y + 1, 5, 5, leaf(index, 2.2));
    default: return roundedRect(x, y, 7, 7, 0) + roundedRect(x + 1, y + 1, 5, 5, 0);
  }
}

export function eyeBallPath(x, y, ball, index = 0) {
  switch (ball) {
    case 'rounded': return roundedRect(x, y, 3, 3, 0.9);
    case 'circle': return circle(x + 1.5, y + 1.5, 1.5);
    case 'leaf': return roundedRect(x, y, 3, 3, leaf(index, 1.4));
    default: return roundedRect(x, y, 3, 3, 0);
  }
}

// --- logo ------------------------------------------------------------------------------------

/** The square of modules cleared for the logo: centred and exactly on the grid. Null without a logo. */
function logoArea(size, s) {
  if (!s.logo) return null;
  let side = Math.floor(size * LOGO_FRACTION);
  if ((side - size) % 2 !== 0) side -= 1;
  // On a transparent background nothing can trim the dots at a round edge, so the whole square is cleared.
  const round = s.plate !== 'rounded' && s.light !== 'transparent';
  return side > 0 ? { start: (size - side) / 2, side, round } : null;
}

function inLogo(x, y, logo) {
  if (!logo || x < logo.start || y < logo.start || x >= logo.start + logo.side || y >= logo.start + logo.side) return false;
  if (!logo.round) return true;
  const r = logo.side / 2;
  return (x + 0.5 - logo.start - r) ** 2 + (y + 0.5 - logo.start - r) ** 2 <= r * r;
}

function logoMarkup({ start, side }, s, margin, accent) {
  const at = start + margin;
  const c = at + side / 2;
  const badge = s.plate === 'badge';
  const knockout = s.light === 'transparent' ? '#ffffff' : s.light;
  const outline = (inset) => (s.plate === 'rounded'
    ? roundedRect(at + inset, at + inset, side - inset * 2, side - inset * 2, (side - inset * 2) * 0.2)
    : circle(c, c, side / 2 - inset));
  const plateFill = badge ? accent : s.light;
  const plate = plateFill === 'transparent' ? '' : `<path fill="${plateFill}" d="${outline(0)}"/>`;
  const inset = side * (badge ? 0.19 : s.plate === 'circle' ? 0.12 : 0.05);
  const box = side - inset * 2;
  if (!isPicture(s.logo)) {
    return `${plate}<svg x="${fmt(at + inset)}" y="${fmt(at + inset)}" width="${fmt(box)}" height="${fmt(box)}" viewBox="1 1 22 22">${iconShapes(s.logo, badge ? knockout : accent, 2.4)}</svg>`;
  }
  // Pictures are clipped to the plate, with a thin rim so they never touch the dots.
  const id = `wq-fill-${++gradients}`;
  const rim = side * (badge ? 0.08 : 0.04);
  return (
    `${plate}<clipPath id="${id}"><path d="${outline(rim)}"/></clipPath>` +
    `<image href="${s.logo}" x="${fmt(at + rim)}" y="${fmt(at + rim)}" width="${fmt(side - rim * 2)}" height="${fmt(side - rim * 2)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${id})"/>`
  );
}

// --- path helpers ----------------------------------------------------------------------------

function circle(cx, cy, r) {
  return `M${fmt(cx - r)} ${fmt(cy)}a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(r * 2)} 0a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-r * 2)} 0z`;
}

/** A rectangle with one corner radius, or four: top-left, top-right, bottom-right, bottom-left. */
export function roundedRect(x, y, w, h, radii) {
  const [tl, tr, br, bl] = Array.isArray(radii) ? radii : [radii, radii, radii, radii];
  const arc = (r, dx, dy) => (r ? `a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(dx)} ${fmt(dy)}` : '');
  return (
    `M${fmt(x + tl)} ${fmt(y)}h${fmt(w - tl - tr)}${arc(tr, tr, tr)}v${fmt(h - tr - br)}${arc(br, -br, br)}` +
    `h${fmt(-(w - br - bl))}${arc(bl, -bl, -bl)}v${fmt(-(h - bl - tl))}${arc(tl, tl, -tl)}z`
  );
}

export const fmt = (n) => Number(n.toFixed(3));
