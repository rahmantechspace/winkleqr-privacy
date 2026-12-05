// Draws an encoded QR symbol (from encoder.js) as SVG markup or onto a canvas.
// No DOM access except in the canvas helpers, so the SVG path builder is unit tested in Node.

/** Module shapes. Finder "eyes" are always drawn as solid frames so every style stays easy to scan. */
export const Shapes = Object.freeze(['square', 'rounded', 'dots']);

const DEFAULTS = Object.freeze({
  margin: 4, // quiet zone in modules; the spec asks for 4
  dark: '#000000',
  light: '#ffffff',
  shape: 'square',
  eyes: 'square', // 'square' | 'rounded'
});

/**
 * @param {{size: number, modules: Uint8Array[]}} qr
 * @param {Partial<typeof DEFAULTS>} [style]
 * @returns {string} A standalone SVG document. Its viewBox is in module units, so it scales without blurring.
 */
export function toSvg(qr, style = {}) {
  const s = normaliseStyle(style);
  const full = qr.size + s.margin * 2;
  const background = s.light === 'transparent' ? '' : `<rect width="${full}" height="${full}" fill="${s.light}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="${s.shape === 'square' ? 'crispEdges' : 'geometricPrecision'}">` +
    background +
    `<path fill="${s.dark}" fill-rule="evenodd" d="${pathData(qr, s)}"/>` +
    '</svg>'
  );
}

/** Paints the symbol onto a canvas `pixels` wide (rounded down to whole pixels per module when `crisp`). */
export function drawToCanvas(canvas, qr, style = {}, pixels = 1024) {
  const s = normaliseStyle(style);
  const full = qr.size + s.margin * 2;
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, pixels, pixels);
  if (s.light !== 'transparent') {
    ctx.fillStyle = s.light;
    ctx.fillRect(0, 0, pixels, pixels);
  }
  ctx.save();
  ctx.scale(pixels / full, pixels / full);
  ctx.fillStyle = s.dark;
  ctx.fill(new Path2D(pathData(qr, s)), 'evenodd');
  ctx.restore();
  return canvas;
}

/** Resolves to a PNG Blob of the symbol. */
export function toPngBlob(qr, style = {}, pixels = 1024) {
  const canvas = drawToCanvas(document.createElement('canvas'), qr, style, pixels);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the PNG'))), 'image/png');
  });
}

// ---------------------------------------------------------------------------------------------

function normaliseStyle(style) {
  const s = { ...DEFAULTS, ...style };
  if (!Shapes.includes(s.shape)) s.shape = DEFAULTS.shape;
  if (!Number.isInteger(s.margin) || s.margin < 0 || s.margin > 16) s.margin = DEFAULTS.margin;
  for (const key of ['dark', 'light']) {
    if (!isSafeColour(s[key])) s[key] = DEFAULTS[key];
  }
  return s;
}

/** Only #rgb/#rrggbb or "transparent" get into the markup, so a colour can never inject attributes. */
function isSafeColour(value) {
  return value === 'transparent' || /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value));
}

/** True for modules that belong to one of the three 7x7 finder patterns. */
function inFinder(x, y, size) {
  return (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
}

/** One SVG path for every dark module, offset by the quiet zone. Exported for tests. */
export function pathData(qr, style = {}) {
  const s = { ...DEFAULTS, ...style };
  const { size, modules } = qr;
  const m = s.margin;
  const parts = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!modules[y][x] || inFinder(x, y, size)) continue;
      const px = x + m;
      const py = y + m;
      if (s.shape === 'dots') {
        parts.push(circle(px + 0.5, py + 0.5, 0.42));
      } else if (s.shape === 'rounded') {
        parts.push(roundedRect(px + 0.06, py + 0.06, 0.88, 0.88, 0.3));
      } else {
        // Merge horizontal runs into one rectangle: smaller files and no hairline gaps between modules.
        let run = 1;
        while (x + run < size && modules[y][x + run] && !inFinder(x + run, y, size)) run++;
        parts.push(`M${px} ${py}h${run}v1h${-run}z`);
        x += run - 1;
      }
    }
  }

  for (const [fx, fy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    parts.push(eye(fx + m, fy + m, s.eyes === 'rounded'));
  }
  return parts.join('');
}

/** A finder pattern: 7x7 frame with a 3x3 centre. Even-odd fill punches the white ring. */
function eye(x, y, rounded) {
  if (!rounded) return `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return roundedRect(x, y, 7, 7, 2) + roundedRect(x + 1, y + 1, 5, 5, 1.4, true) + roundedRect(x + 2, y + 2, 3, 3, 0.9);
}

function circle(cx, cy, r) {
  return `M${fmt(cx - r)} ${fmt(cy)}a${r} ${r} 0 1 0 ${fmt(r * 2)} 0a${r} ${r} 0 1 0 ${fmt(-r * 2)} 0z`;
}

/** Clockwise rounded rectangle, or counter-clockwise when `reverse` (used for holes). */
function roundedRect(x, y, w, h, r, reverse = false) {
  const k = fmt;
  if (!reverse) {
    return (
      `M${k(x + r)} ${k(y)}h${k(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${k(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}` +
      `h${k(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${k(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}z`
    );
  }
  return (
    `M${k(x + r)} ${k(y)}a${r} ${r} 0 0 0 ${-r} ${r}v${k(h - 2 * r)}a${r} ${r} 0 0 0 ${r} ${r}h${k(w - 2 * r)}` +
    `a${r} ${r} 0 0 0 ${r} ${-r}v${k(-(h - 2 * r))}a${r} ${r} 0 0 0 ${-r} ${-r}z`
  );
}

const fmt = (n) => Number(n.toFixed(3));
