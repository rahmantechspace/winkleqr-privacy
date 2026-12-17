// The frame around a code, with a caption such as "Scan me": the same four frames as the apps, plus none.
import { contrastRatio } from '../color.js?v=9eb2779504';
import { escapeXml } from '../xml.js?v=9eb2779504';
import { fmt, isHex, normaliseStyle, panelMarkup, roundedRect } from './render.js?v=9eb2779504';

export const Frames = Object.freeze(['none', 'banner', 'card', 'outline', 'bubble']);
export const MAX_CAPTION = 32;
const FONT = "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** Where everything goes, in modules, around a code panel `p` wide. Same proportions as the apps. */
function geometry(frame, p, hasCaption) {
  switch (frame) {
    case 'banner': {
      const b = p * 0.045;
      const band = hasCaption ? p * 0.19 : b;
      return { width: p + 2 * b, height: p + b + band, x: b, y: b, panelRadius: p * 0.04, radius: p * 0.07, caption: [b, b + p, p, band] };
    }
    case 'card': {
      const b = p * 0.07;
      const band = hasCaption ? p * 0.2 : b;
      return { width: p + 2 * b, height: p + b + band, x: b, y: band, panelRadius: p * 0.06, radius: p * 0.1, caption: [b, 0, p, band] };
    }
    case 'outline': {
      const stroke = p * 0.022;
      const pad = stroke + p * 0.02;
      const band = hasCaption ? p * 0.17 : 0;
      return { width: p + 2 * pad, height: p + 2 * pad + band, x: pad, y: pad, panelRadius: 0, radius: p * 0.08, stroke, caption: [pad, pad + p, p, band] };
    }
    case 'bubble': {
      const pointer = p * 0.035;
      const pill = hasCaption ? p * 0.155 : 0;
      const gap = hasCaption ? pointer * 1.2 : 0;
      return { width: p, height: p + gap + pill + (hasCaption ? p * 0.04 : 0), x: 0, y: 0, panelRadius: 0, radius: p * 0.05, pointer, caption: [p * 0.08, p + gap, p * 0.84, pill] };
    }
    default:
      return { width: p, height: p, x: 0, y: 0, panelRadius: 0, radius: 0 };
  }
}

/**
 * The code in its frame, as a standalone SVG document.
 * @param {object} style As for toSvg, plus `frame`, `frameColour` and `caption` (empty hides the caption).
 */
export function toFramedSvg(qr, style = {}) {
  const s = normaliseStyle(style);
  const frame = Frames.includes(style.frame) ? style.frame : 'none';
  const colour = isHex(style.frameColour) ? style.frameColour : '#00504a';
  const caption = String(style.caption ?? '').trim().slice(0, MAX_CAPTION);
  const p = qr.size + s.margin * 2;
  const g = geometry(frame, p, caption !== '');
  const whole = roundedRect(0, 0, g.width, g.height, g.radius);
  const open = s.light === 'transparent';

  let behind = '';
  if (frame === 'banner' || frame === 'card') {
    // Even-odd leaves a hole for the panel, so a transparent code stays transparent instead of showing the frame.
    behind = `<path fill="${colour}" fill-rule="evenodd" d="${whole}${roundedRect(g.x, g.y, p, p, g.panelRadius)}"/>`;
  } else if (frame !== 'none') {
    if (!open) behind = `<path fill="${s.light}" d="${whole}"/>`;
    if (frame === 'outline') {
      const i = g.stroke / 2;
      behind += `<path fill="none" stroke="${colour}" stroke-width="${fmt(g.stroke)}" d="${roundedRect(i, i, g.width - g.stroke, g.height - g.stroke, g.radius - i)}"/>`;
    }
  }
  const panel = panelMarkup(qr, s, g.panelRadius || (frame === 'bubble' ? g.radius : 0));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(g.width)} ${fmt(g.height)}">${behind}` +
    `<g transform="translate(${fmt(g.x)} ${fmt(g.y)})">${panel}</g>${caption && g.caption ? captionMarkup(caption, frame, g, colour) : ''}</svg>`
  );
}

/** White or black, whichever reads better on `background`. */
const textOn = (background) => (contrastRatio('#ffffff', background) >= contrastRatio('#000000', background) ? '#ffffff' : '#000000');

function captionMarkup(caption, frame, g, colour) {
  const [x, y, w, h] = g.caption;
  const bubble = frame === 'bubble';
  // There is no text measuring without a DOM: bold sans averages about 0.6 em a letter, wide scripts about 1 em.
  const ems = [...caption].reduce((n, c) => n + (c.codePointAt(0) > 0x2e7f ? 1.05 : 0.6), 0);
  const size = Math.min(h * (bubble ? 0.56 : 0.5), (w * 0.86) / ems);
  const cx = x + w / 2;
  let pill = '';
  if (bubble) {
    const pw = Math.min(w, size * ems + h * 1.1);
    const t = g.pointer;
    pill = `<path fill="${colour}" d="${roundedRect(cx - pw / 2, y, pw, h, h / 2)}M${fmt(cx - t)} ${fmt(y + 0.05)}L${fmt(cx)} ${fmt(y - t)}L${fmt(cx + t)} ${fmt(y + 0.05)}z"/>`;
  }
  return (
    `${pill}<text x="${fmt(cx)}" y="${fmt(y + h / 2 + size * 0.36)}" text-anchor="middle" font-family="${FONT}" font-size="${fmt(size)}" ` +
    `font-weight="700" fill="${frame === 'outline' ? colour : textOn(colour)}">${escapeXml(caption)}</text>`
  );
}
