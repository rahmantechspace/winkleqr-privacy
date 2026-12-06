// Poster designs: each turns the visitor's words, a colour theme and an encoded QR symbol into one standalone SVG
// document. Web versions of the apps' poster templates. No DOM access, so every design is unit tested in Node.
// Everything typed is XML-escaped before it reaches the markup, and colours come only from this file.
import { toSvg } from '../qr/render.js?v=397f34e122';

const SANS = "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const SCRIPT = "'Snell Roundhand', 'Segoe Script', 'Apple Chancery', 'Brush Script MT', cursive";
const BOLD = "Impact, 'Haettenschweiler', 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";

/** Escapes text for use inside SVG/XML text and attribute values. */
export function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Greedy word wrap by character count: SVG text does not wrap by itself. Long words are kept whole. */
export function wrap(text, maxChars, maxLines = 3) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + ' ' + word).length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1]}…`;
  }
  return lines;
}

/** Centred (or anchored) multi-line text block. `lineHeight` is in px. */
function text(lines, { x, y, size, family, fill, weight = 400, anchor = 'middle', spacing = 0, lineHeight = size * 1.2, style = '' }) {
  const list = Array.isArray(lines) ? lines : [lines];
  if (!list.length || list.every((l) => !String(l).trim())) return '';
  const tspans = list.map((line, i) => `<tspan x="${x}" dy="${i ? lineHeight : 0}">${escapeXml(line)}</tspan>`).join('');
  return (
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}"` +
    `${spacing ? ` letter-spacing="${spacing}"` : ''}${style ? ` font-style="${style}"` : ''} fill="${fill}">${tspans}</text>`
  );
}

/** The QR symbol as a nested <svg>, on a white plate so it scans whatever the poster's colours. */
function qrBlock(qr, style, { x, y, size, radius = 18, plate = '#ffffff', pad = 14, shadow }) {
  const symbol = toSvg(qr, { ...style, light: '#ffffff', margin: 1 }).replace('<svg ', `<svg x="${x + pad}" y="${y + pad}" width="${size - pad * 2}" height="${size - pad * 2}" `);
  const offset = shadow ? `<rect x="${x + 10}" y="${y + 10}" width="${size}" height="${size}" rx="${radius}" fill="${shadow}"/>` : '';
  return `${offset}<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="${plate}"/>${symbol}`;
}

/** A rounded label centred on x, sized roughly to its text. */
function pill(label, { x, y, size, fill, color, weight = 700, family = SANS }) {
  if (!String(label).trim()) return '';
  const w = Math.min(520, 60 + String(label).length * size * 0.62);
  const h = size * 2.2;
  return `<rect x="${(x - w / 2).toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="${h / 2}" fill="${fill}"/>` +
    text(label, { x, y: y + h / 2 + size * 0.36, size, family, fill: color, weight });
}

const sparkle = (x, y, r, fill) =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="${fill}"/>`;
const heart = (x, y, s, fill, rotate = 0) =>
  `<path transform="translate(${x} ${y}) rotate(${rotate}) scale(${s})" d="M0 6C-6 0-12 -4-12 -10a6 6 0 0 1 12 -2a6 6 0 0 1 12 2c0 6-6 10-12 16z" fill="${fill}"/>`;
const star = (x, y, r, fill) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};
const dots = (x, y, cols, rows, gap, fill) => {
  let out = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out += `<circle cx="${x + c * gap}" cy="${y + r * gap}" r="2.4" fill="${fill}"/>`;
  return out;
};
const sprig = (x, y, flip, fill) => {
  const s = flip ? -1 : 1;
  let leaves = '';
  for (let i = 0; i < 5; i++) {
    const ly = y + 30 + i * 34;
    leaves += `<path d="M${x} ${ly}q${12 * s} -14 ${24 * s} -10q${-8 * s} 12 ${-24 * s} 10z" fill="${fill}"/>`;
    leaves += `<path d="M${x} ${ly + 14}q${-12 * s} -14 ${-22 * s} -8q${8 * s} 12 ${22 * s} 8z" fill="${fill}"/>`;
  }
  return `<path d="M${x} ${y}c${8 * s} 60 ${-8 * s} 130 0 200" stroke="${fill}" stroke-width="3" fill="none"/>${leaves}`;
};
const flower = (x, y, r, petal, centre) => {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    out += `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${r * 0.75}" fill="${petal}"/>`;
  }
  return `${out}<circle cx="${x}" cy="${y}" r="${r * 0.6}" fill="${centre}"/>`;
};
const confetti = (colours) => {
  const bits = [[70, 90, 20], [520, 70, -30], [110, 300, 45], [500, 330, 10], [60, 620, -15], [540, 600, 35], [180, 50, 60], [420, 120, -50], [300, 40, 15], [90, 470, 70], [520, 470, -65]];
  return bits.map(([x, y, r], i) => `<rect x="${x}" y="${y}" width="16" height="7" rx="3" transform="rotate(${r} ${x + 8} ${y + 3})" fill="${colours[i % colours.length]}"/>`).join('');
};

export const DESIGNS = [
  {
    id: 'scan-here',
    name: 'Scan here',
    width: 600,
    height: 750,
    themes: [
      { name: 'Citrus', bg: '#f9e17a', ink: '#16181c', accent: '#2f45d6', spark: '#e0452f', small: '#3a2f12' },
      { name: 'Mint', bg: '#bfeee0', ink: '#12302a', accent: '#e05a3a', spark: '#1f7a6d', small: '#20423b' },
      { name: 'Night', bg: '#1d1f3a', ink: '#ffffff', accent: '#ffcf4a', spark: '#ff7aa8', small: '#d7d9f0' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'SCAN HERE', max: 14 },
      { key: 'footer', label: 'Small print', value: 'Point your phone camera at the code', max: 60 },
    ],
    draw: ({ title, footer }, qr, style, c) =>
      `<rect width="600" height="750" rx="36" fill="${c.bg}"/>` +
      text(title.toUpperCase(), { x: 300, y: 150, size: title.length > 10 ? 72 : 96, family: BOLD, fill: c.ink, weight: 800, spacing: 1 }) +
      `<path d="M190 196q27 -18 55 0t55 0t55 0t55 0" stroke="${c.accent}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
      sparkle(72, 128, 20, c.spark) + sparkle(530, 150, 16, c.spark) + sparkle(546, 600, 12, c.accent) +
      `<path d="M78 290q-10 70 50 120m0 0l-26 -4m26 4l-4 -26" stroke="${c.ink}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
      `<path d="M522 290q10 70 -50 120m0 0l26 -4m-26 4l4 -26" stroke="${c.ink}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
      qrBlock(qr, style, { x: 150, y: 248, size: 300, shadow: c.accent }) +
      text(wrap(footer, 40, 2), { x: 300, y: 650, size: 22, family: SANS, fill: c.small, weight: 600, lineHeight: 30 }),
  },
  {
    id: 'menu',
    name: 'Café menu',
    width: 600,
    height: 848,
    themes: [
      { name: 'Paper', bg: '#fbf3e6', line: '#8a5a2b', title: '#2b5f4f', body: '#6b5a4a', leaf: '#5f7f4f' },
      { name: 'Slate', bg: '#22282c', line: '#d9b26f', title: '#f3ead8', body: '#c9c2b4', leaf: '#8fae7e' },
      { name: 'Rose', bg: '#fbeeee', line: '#a4515a', title: '#6e2a33', body: '#7a5a5e', leaf: '#b77a80' },
    ],
    fields: [
      { key: 'kicker', label: 'Top line', value: 'WELCOME', max: 24 },
      { key: 'title', label: 'Headline', value: 'Scan our menu', max: 28 },
      { key: 'message', label: 'Message', value: 'Point your phone camera at the code to see today’s dishes', max: 90 },
      { key: 'footer', label: 'Sign-off', value: 'Enjoy your meal', max: 24 },
    ],
    draw: ({ kicker, title, message, footer }, qr, style, c) =>
      `<rect width="600" height="848" fill="${c.bg}"/>` +
      `<rect x="22" y="22" width="556" height="804" rx="10" fill="none" stroke="${c.line}" stroke-width="3"/>` +
      `<rect x="34" y="34" width="532" height="780" rx="6" fill="none" stroke="${c.line}" stroke-width="1.2"/>` +
      `<path d="M282 78v34m-8 -34v14a8 8 0 0 0 16 0v-14m30 0c-10 0-14 12-14 24h8v10" stroke="${c.line}" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
      text(kicker.toUpperCase(), { x: 300, y: 160, size: 16, family: SANS, fill: c.line, weight: 700, spacing: 6 }) +
      text(wrap(title, 16, 2), { x: 300, y: title.length > 16 ? 222 : 246, size: 60, family: SERIF, fill: c.title, weight: 700, lineHeight: 66 }) +
      `<path d="M220 300h70m20 0h70" stroke="${c.line}" stroke-width="1.5"/><circle cx="300" cy="300" r="4" fill="${c.line}"/>` +
      text(wrap(message, 44, 2), { x: 300, y: 340, size: 18, family: SANS, fill: c.body, lineHeight: 26 }) +
      sprig(110, 420, false, c.leaf) + sprig(490, 420, true, c.leaf) +
      qrBlock(qr, style, { x: 160, y: 400, size: 280, radius: 14 }) +
      text(footer, { x: 300, y: 760, size: 40, family: SCRIPT, fill: c.line, style: 'italic' }),
  },
  {
    id: 'wifi',
    name: 'Guest Wi-Fi',
    width: 600,
    height: 848,
    themes: [
      { name: 'Mint', bg: '#f7fbfa', blob: '#c4ebe3', main: '#1f7a6d', ink: '#16181c', body: '#3d4a48', dots: '#e3a14a' },
      { name: 'Sky', bg: '#f4f8ff', blob: '#cfe0ff', main: '#2e5bd8', ink: '#121a33', body: '#3c4660', dots: '#f08a5d' },
      { name: 'Sunny', bg: '#fffaf0', blob: '#ffe3a3', main: '#b25a00', ink: '#2a1c08', body: '#5a4a35', dots: '#1f7a6d' },
    ],
    fields: [
      { key: 'kicker', label: 'Top line', value: 'Be our guest', max: 24 },
      { key: 'title', label: 'Headline', value: 'Wi-Fi for guests', max: 24 },
      { key: 'network', label: 'Network name', value: 'Café Guest', max: 28 },
      { key: 'message', label: 'Message', value: 'Scan with your phone camera to join. No password typing.', max: 80 },
      { key: 'footer', label: 'Small print', value: 'Ask us if you need a hand', max: 36 },
    ],
    draw: ({ kicker, title, network, message, footer }, qr, style, c) =>
      `<rect width="600" height="848" fill="${c.bg}"/>` +
      dots(48, 52, 6, 4, 16, c.dots) + dots(470, 420, 4, 6, 16, c.dots) +
      `<g fill="none" stroke="${c.main}" stroke-width="7" stroke-linecap="round"><path d="M262 120a56 56 0 0 1 76 0"/><path d="M276 136a34 34 0 0 1 48 0"/></g><circle cx="300" cy="152" r="7" fill="${c.main}"/>` +
      text(kicker, { x: 300, y: 214, size: 36, family: SCRIPT, fill: c.main, style: 'italic' }) +
      text(wrap(title, 18, 2), { x: 300, y: 286, size: 54, family: SANS, fill: c.ink, weight: 800, lineHeight: 60 }) +
      `<path d="M140 470c-20-90 60-150 160-140s190 40 170 140-60 190-170 180-140-90-160-180z" fill="${c.blob}"/>` +
      qrBlock(qr, style, { x: 165, y: 350, size: 270, radius: 16 }) +
      pill(network.trim() ? `Network: ${network}` : '', { x: 300, y: 650, size: 18, fill: c.main, color: '#ffffff' }) +
      text(wrap(message, 44, 2), { x: 300, y: 736, size: 18, family: SANS, fill: c.body, lineHeight: 26 }) +
      text(footer.toUpperCase(), { x: 300, y: 806, size: 12, family: SANS, fill: c.body, weight: 700, spacing: 3 }),
  },
  {
    id: 'follow',
    name: 'Follow us',
    width: 600,
    height: 600,
    themes: [
      { name: 'Sunset', from: '#f59b7c', to: '#e5603f', ink: '#4a1a1a', spark: '#ffd36b', deep: '#6b2a36' },
      { name: 'Grape', from: '#a98bff', to: '#6a3fd8', ink: '#1d0f3d', spark: '#ffe27a', deep: '#2b1460' },
      { name: 'Ocean', from: '#6fd6e0', to: '#2486b8', ink: '#08283a', spark: '#fff2a8', deep: '#0b3c5a' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'Follow us', max: 18 },
      { key: 'message', label: 'Message', value: 'Scan for news, offers and what we’re up to', max: 60 },
      { key: 'handle', label: 'Handle', value: '@winkleqr', max: 28 },
    ],
    draw: ({ title, message, handle }, qr, style, c) =>
      `<defs><linearGradient id="g-follow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.from}"/><stop offset="1" stop-color="${c.to}"/></linearGradient></defs>` +
      '<rect width="600" height="600" rx="40" fill="url(#g-follow)"/>' +
      '<path d="M120 300c-10-110 90-160 190-150s170 70 160 170-90 150-190 140-150-60-160-160z" fill="#ffffff" opacity=".16"/>' +
      text(title, { x: 300, y: 110, size: 66, family: SCRIPT, fill: c.ink, weight: 700, style: 'italic' }) +
      text(wrap(message, 46, 2), { x: 300, y: 150, size: 17, family: SANS, fill: c.ink, lineHeight: 22 }) +
      sparkle(84, 168, 16, c.spark) + sparkle(520, 164, 18, c.spark) + sparkle(556, 520, 12, c.spark) +
      heart(86, 300, 1.4, c.spark, -12) + heart(512, 380, 1.2, c.spark, 14) + heart(500, 520, 1.3, c.deep, 8) +
      `<path d="M86 548q30 -40 80 -50m0 0l-20 -4m20 4l-10 18" stroke="${c.ink}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      qrBlock(qr, style, { x: 175, y: 196, size: 250, radius: 16, shadow: c.deep }) +
      pill(handle, { x: 300, y: 482, size: 19, fill: c.deep, color: '#ffffff' }),
  },
  {
    id: 'business',
    name: 'Business card',
    width: 600,
    height: 600,
    themes: [
      { name: 'Teal', bg: '#ffffff', band: '#2b6b5f', ink: '#1d2b2a', accent: '#a0612d', plate: '#f6f6f3' },
      { name: 'Ink', bg: '#16181c', band: '#d9b26f', ink: '#f4f1ea', accent: '#d9b26f', plate: '#ffffff' },
      { name: 'Blush', bg: '#fdf4f1', band: '#b5545c', ink: '#3a1f22', accent: '#b5545c', plate: '#ffffff' },
    ],
    fields: [
      { key: 'company', label: 'Company', value: 'Northlight Studio', max: 28 },
      { key: 'name', label: 'Your name', value: 'Ada Bergström', max: 30 },
      { key: 'footer', label: 'Website or email', value: 'example.com/ada', max: 34 },
    ],
    draw: ({ company, name, footer }, qr, style, c) =>
      `<rect width="600" height="600" rx="28" fill="${c.bg}"/>` +
      `<path d="M0 480h600v92a28 28 0 0 1 -28 28h-544a28 28 0 0 1 -28 -28z" fill="${c.band}"/>` +
      text(company.toUpperCase(), { x: 44, y: 150, size: 14, family: SANS, fill: c.accent, weight: 800, spacing: 3, anchor: 'start' }) +
      text(wrap(name, 11, 3), { x: 44, y: 206, size: 40, family: SERIF, fill: c.ink, lineHeight: 46, anchor: 'start' }) +
      `<rect x="44" y="${name.length > 11 ? 290 : 244}" width="56" height="4" rx="2" fill="${c.accent}"/>` +
      qrBlock(qr, style, { x: 330, y: 110, size: 230, radius: 14, plate: c.plate }) +
      text(['SCAN TO SAVE', 'MY CONTACT'], { x: 445, y: 380, size: 13, family: SANS, fill: c.ink, weight: 700, spacing: 3, lineHeight: 20 }) +
      text(footer, { x: 44, y: 548, size: 22, family: SANS, fill: c.bg === '#16181c' ? '#16181c' : '#ffffff', weight: 600, anchor: 'start' }),
  },
  {
    id: 'wedding',
    name: 'Wedding',
    width: 600,
    height: 848,
    themes: [
      { name: 'Blush', bg: '#f4e4e0', arch: '#fbf3f0', line: '#c98a7c', petal: '#e3a59a', centre: '#c4675a', title: '#b0655a', ink: '#5a3a35' },
      { name: 'Sage', bg: '#e6ece3', arch: '#f6f8f3', line: '#8aa283', petal: '#b9cbb2', centre: '#5f7f57', title: '#55724e', ink: '#2f3b2c' },
      { name: 'Navy', bg: '#1f2a44', arch: '#28365a', line: '#d9b26f', petal: '#e9c98f', centre: '#c99a4a', title: '#f1d9a6', ink: '#f4ead6' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'Share the love', max: 22 },
      { key: 'message', label: 'Message', value: 'Scan to see our photos and add your own from the day', max: 70 },
      { key: 'names', label: 'Names', value: 'Emma & Noah', max: 26 },
      { key: 'date', label: 'Date', value: '14 June 2027', max: 24 },
    ],
    draw: ({ title, message, names, date }, qr, style, c) =>
      `<rect width="600" height="848" fill="${c.bg}"/>` +
      `<path d="M70 848V300a230 230 0 0 1 460 0v548z" fill="${c.arch}" stroke="${c.line}" stroke-width="3"/>` +
      `<path d="M86 848V302a214 214 0 0 1 428 0v546" fill="none" stroke="${c.line}" stroke-width="1.2"/>` +
      flower(300, 88, 12, c.petal, c.centre) + flower(258, 104, 7, c.petal, c.centre) + flower(342, 104, 7, c.petal, c.centre) +
      `<path d="M200 110q40 -20 70 -10M400 110q-40 -20 -70 -10" stroke="${c.line}" stroke-width="2" fill="none"/>` +
      flower(110, 800, 12, c.petal, c.centre) + flower(150, 776, 7, c.petal, c.centre) +
      flower(490, 800, 12, c.petal, c.centre) + flower(450, 776, 7, c.petal, c.centre) +
      text(title, { x: 300, y: 214, size: 56, family: SCRIPT, fill: c.title, style: 'italic' }) +
      text(wrap(message, 38, 2), { x: 300, y: 262, size: 16, family: SANS, fill: c.ink, lineHeight: 22 }) +
      qrBlock(qr, style, { x: 175, y: 320, size: 250, radius: 14 }) +
      text(names, { x: 300, y: 650, size: 42, family: SERIF, fill: c.ink }) +
      text(date.toUpperCase(), { x: 300, y: 698, size: 15, family: SANS, fill: c.ink, weight: 700, spacing: 4 }),
  },
  {
    id: 'pay',
    name: 'Pay here',
    width: 600,
    height: 750,
    themes: [
      { name: 'Emerald', bg: '#0f5c4d', card: '#ffffff', ink: '#ffffff', accent: '#ffd36b', body: '#cfe7e0' },
      { name: 'Royal', bg: '#2b2f8f', card: '#ffffff', ink: '#ffffff', accent: '#7ee0c3', body: '#d4d6f5' },
      { name: 'Clean', bg: '#f3f4f2', card: '#ffffff', ink: '#16181c', accent: '#00796e', body: '#545a63' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'Scan to pay', max: 18 },
      { key: 'business', label: 'Business name', value: 'Corner Bakery', max: 28 },
      { key: 'message', label: 'Message', value: 'Open your banking or payment app and scan. Thank you!', max: 70 },
    ],
    draw: ({ title, business, message }, qr, style, c) =>
      `<rect width="600" height="750" rx="36" fill="${c.bg}"/>` +
      `<circle cx="540" cy="70" r="120" fill="${c.accent}" opacity=".18"/><circle cx="40" cy="700" r="140" fill="${c.accent}" opacity=".12"/>` +
      `<g transform="translate(270 70)" fill="none" stroke="${c.accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="8" width="60" height="40" rx="8"/><path d="M0 22h60M12 38h14"/></g>` +
      text(title, { x: 300, y: 186, size: 58, family: SANS, fill: c.ink, weight: 800 }) +
      text(business, { x: 300, y: 228, size: 22, family: SANS, fill: c.accent, weight: 700 }) +
      qrBlock(qr, style, { x: 150, y: 262, size: 300, radius: 24, plate: c.card }) +
      text(wrap(message, 40, 2), { x: 300, y: 620, size: 20, family: SANS, fill: c.body, lineHeight: 28 }) +
      text('✓ SECURE · CONTACTLESS', { x: 300, y: 700, size: 13, family: SANS, fill: c.accent, weight: 800, spacing: 3 }),
  },
  {
    id: 'review',
    name: 'Review us',
    width: 600,
    height: 750,
    themes: [
      { name: 'Gold', bg: '#fff8e6', ink: '#2a1f05', star: '#f2b300', accent: '#c26a00', body: '#5a4a2a' },
      { name: 'Berry', bg: '#fdeef3', ink: '#3a0d1d', star: '#ff9f1c', accent: '#c2185b', body: '#6a4050' },
      { name: 'Dark', bg: '#15171b', ink: '#ffffff', star: '#ffc94a', accent: '#ffc94a', body: '#b8bcc4' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'Loved your visit?', max: 24 },
      { key: 'message', label: 'Message', value: 'Scan to leave us a quick review. It really helps a small business.', max: 80 },
      { key: 'footer', label: 'Sign-off', value: 'Thank you!', max: 24 },
    ],
    draw: ({ title, message, footer }, qr, style, c) =>
      `<rect width="600" height="750" rx="36" fill="${c.bg}"/>` +
      [180, 240, 300, 360, 420].map((x) => star(x, 92, 24, c.star)).join('') +
      text(wrap(title, 18, 2), { x: 300, y: 184, size: 50, family: SERIF, fill: c.ink, weight: 700, lineHeight: 56 }) +
      text(wrap(message, 44, 2), { x: 300, y: title.length > 18 ? 290 : 236, size: 18, family: SANS, fill: c.body, lineHeight: 26 }) +
      qrBlock(qr, style, { x: 160, y: 310, size: 280, radius: 20, shadow: c.star }) +
      text(footer, { x: 300, y: 680, size: 44, family: SCRIPT, fill: c.accent, style: 'italic' }),
  },
  {
    id: 'party',
    name: 'Party',
    width: 600,
    height: 848,
    themes: [
      { name: 'Confetti', bg: '#1b1446', ink: '#ffffff', accent: '#ff5fa2', body: '#d9d3ff', bits: ['#ff5fa2', '#ffd23f', '#3ee0b0', '#5aa9ff'] },
      { name: 'Pop', bg: '#ffe9f2', ink: '#2a0f3d', accent: '#7b2ff7', body: '#5a3a6a', bits: ['#7b2ff7', '#ff8a00', '#00b3a4', '#ff3d7f'] },
      { name: 'Gold', bg: '#141414', ink: '#f6e7c1', accent: '#e3b04b', body: '#cfc2a0', bits: ['#e3b04b', '#f6e7c1', '#b8862e', '#fff3d1'] },
    ],
    fields: [
      { key: 'kicker', label: 'Top line', value: 'YOU’RE INVITED', max: 24 },
      { key: 'title', label: 'Event', value: 'Maya’s 30th', max: 22 },
      { key: 'when', label: 'When', value: 'Saturday 12 June · 8 pm', max: 36 },
      { key: 'message', label: 'Message', value: 'Scan for the address, playlist and to RSVP', max: 70 },
    ],
    draw: ({ kicker, title, when, message }, qr, style, c) =>
      `<rect width="600" height="848" fill="${c.bg}"/>` + confetti(c.bits) +
      text(kicker.toUpperCase(), { x: 300, y: 150, size: 18, family: SANS, fill: c.accent, weight: 800, spacing: 6 }) +
      text(wrap(title, 14, 2), { x: 300, y: 236, size: 74, family: BOLD, fill: c.ink, weight: 800, lineHeight: 78 }) +
      text(when, { x: 300, y: title.length > 14 ? 380 : 300, size: 22, family: SANS, fill: c.body, weight: 700 }) +
      qrBlock(qr, style, { x: 175, y: 400, size: 250, radius: 20, shadow: c.accent }) +
      text(wrap(message, 40, 2), { x: 300, y: 730, size: 20, family: SANS, fill: c.body, lineHeight: 28 }),
  },
  {
    id: 'sale',
    name: 'Sale',
    width: 600,
    height: 750,
    themes: [
      { name: 'Red', bg: '#e8322d', ink: '#ffffff', tag: '#ffe14d', tagInk: '#1a1a1a' },
      { name: 'Black', bg: '#111111', ink: '#ffffff', tag: '#ff4d6d', tagInk: '#ffffff' },
      { name: 'Lime', bg: '#c6f432', ink: '#10210a', tag: '#10210a', tagInk: '#c6f432' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'SALE', max: 10 },
      { key: 'offer', label: 'Offer', value: 'UP TO 50% OFF', max: 20 },
      { key: 'message', label: 'Message', value: 'Scan to shop the deals online', max: 50 },
    ],
    draw: ({ title, offer, message }, qr, style, c) =>
      `<rect width="600" height="750" rx="36" fill="${c.bg}"/>` +
      `<path d="M0 640l600 -90v164a36 36 0 0 1 -36 36h-528a36 36 0 0 1 -36 -36z" fill="#000000" opacity=".12"/>` +
      text(title.toUpperCase(), { x: 300, y: 190, size: title.length > 6 ? 110 : 170, family: BOLD, fill: c.ink, weight: 800, spacing: 2 }) +
      `<g transform="rotate(-4 300 240)">${pill(offer.toUpperCase(), { x: 300, y: 218, size: 24, fill: c.tag, color: c.tagInk, weight: 800 })}</g>` +
      qrBlock(qr, style, { x: 175, y: 320, size: 250, radius: 18 }) +
      text(wrap(message, 36, 2), { x: 300, y: 640, size: 24, family: SANS, fill: c.ink, weight: 700, lineHeight: 32 }),
  },
  {
    id: 'property',
    name: 'For sale',
    width: 600,
    height: 848,
    themes: [
      { name: 'Navy', bg: '#ffffff', band: '#1c2b4a', ink: '#1c2b4a', accent: '#c8a24a', body: '#4a5568' },
      { name: 'Forest', bg: '#ffffff', band: '#24483b', ink: '#24483b', accent: '#e07a3f', body: '#4a5a52' },
      { name: 'Charcoal', bg: '#f5f3ef', band: '#2b2b2b', ink: '#2b2b2b', accent: '#d43f3a', body: '#555555' },
    ],
    fields: [
      { key: 'title', label: 'Headline', value: 'FOR SALE', max: 14 },
      { key: 'address', label: 'Address', value: '12 Linden Grove', max: 32 },
      { key: 'details', label: 'Details', value: '3 bed · 2 bath · garden', max: 40 },
      { key: 'footer', label: 'Agent or phone', value: 'Northlight Homes · 020 7946 0000', max: 44 },
    ],
    draw: ({ title, address, details, footer }, qr, style, c) =>
      `<rect width="600" height="848" fill="${c.bg}"/>` +
      `<rect width="600" height="210" fill="${c.band}"/>` +
      `<path d="M300 52l-46 38v46h92v-46z" fill="none" stroke="${c.accent}" stroke-width="5" stroke-linejoin="round"/><rect x="290" y="108" width="20" height="28" fill="${c.accent}"/>` +
      text(title.toUpperCase(), { x: 300, y: 188, size: 44, family: SANS, fill: '#ffffff', weight: 800, spacing: 6 }) +
      text(address, { x: 300, y: 278, size: 34, family: SERIF, fill: c.ink, weight: 700 }) +
      text(details, { x: 300, y: 318, size: 19, family: SANS, fill: c.body }) +
      qrBlock(qr, style, { x: 170, y: 352, size: 260, radius: 16, plate: '#ffffff' }) +
      `<rect x="168" y="350" width="264" height="264" rx="18" fill="none" stroke="${c.accent}" stroke-width="3"/>` +
      text('SCAN FOR PHOTOS, PRICE AND VIEWINGS', { x: 300, y: 660, size: 14, family: SANS, fill: c.accent, weight: 800, spacing: 2 }) +
      `<rect x="40" y="720" width="520" height="2" fill="${c.band}" opacity=".2"/>` +
      text(footer, { x: 300, y: 774, size: 20, family: SANS, fill: c.ink, weight: 700 }),
  },
  {
    id: 'table',
    name: 'Table number',
    width: 600,
    height: 750,
    themes: [
      { name: 'Terracotta', bg: '#f3e3d3', ink: '#5a2e1a', accent: '#c4622d', body: '#6e4a36' },
      { name: 'Olive', bg: '#eef0e2', ink: '#33401f', accent: '#6b7f2a', body: '#4f5a3c' },
      { name: 'Noir', bg: '#1c1c1c', ink: '#f5efe6', accent: '#d9b26f', body: '#cfc6b8' },
    ],
    fields: [
      { key: 'label', label: 'Label', value: 'TABLE', max: 12 },
      { key: 'number', label: 'Number', value: '7', max: 4 },
      { key: 'message', label: 'Message', value: 'Scan to see the menu and order from your table', max: 70 },
    ],
    draw: ({ label, number, message }, qr, style, c) =>
      `<rect width="600" height="750" rx="36" fill="${c.bg}"/>` +
      `<circle cx="300" cy="150" r="96" fill="none" stroke="${c.accent}" stroke-width="4"/>` +
      text(label.toUpperCase(), { x: 300, y: 110, size: 16, family: SANS, fill: c.accent, weight: 800, spacing: 6 }) +
      text(number, { x: 300, y: 196, size: number.length > 2 ? 64 : 96, family: SERIF, fill: c.ink, weight: 700 }) +
      qrBlock(qr, style, { x: 175, y: 290, size: 250, radius: 18 }) +
      text(wrap(message, 38, 2), { x: 300, y: 600, size: 21, family: SANS, fill: c.body, lineHeight: 30 }) +
      `<path d="M220 690h160" stroke="${c.accent}" stroke-width="2"/>`,
  },
];

/** Print sizes for the PDF, in PostScript points (1/72 inch). The page turns to match the poster's orientation. */
const MM = 72 / 25.4;
export const PAPER = Object.freeze({
  a4: { name: 'A4', width: 210 * MM, height: 297 * MM },
  letter: { name: 'US Letter', width: 612, height: 792 },
  a5: { name: 'A5', width: 148 * MM, height: 210 * MM },
  a6: { name: 'A6', width: 105 * MM, height: 148 * MM },
  card: { name: 'card', width: 55 * MM, height: 85 * MM },
  sticker: { name: 'sticker', width: 60 * MM, height: 60 * MM },
});

/** The page for a design: the paper turned to the design's orientation, with a margin that suits its size. */
export function pageFor(design, paper) {
  const portrait = design.height >= design.width;
  const [short, long] = [Math.min(paper.width, paper.height), Math.max(paper.width, paper.height)];
  const width = portrait ? short : long;
  const height = portrait ? long : short;
  return { name: paper.name, width, height, margin: Math.min(28, short * 0.05) };
}

/** Field values with each design's defaults filled in and every value trimmed to its limit. */
export function fieldValues(design, values = {}) {
  return Object.fromEntries(design.fields.map((f) => [f.key, String(values[f.key] ?? f.value).slice(0, f.max)]));
}

/**
 * @param {typeof DESIGNS[number]} design
 * @param {{size: number, modules: Uint8Array[]}} qr
 * @param {object} [style] dark colour and module shapes, as for toSvg
 * @param {Record<string,string>} [values] the visitor's words, keyed by field
 * @param {number} [theme] index into design.themes
 * @returns {string} a standalone SVG document
 */
export function renderPoster(design, qr, style = {}, values = {}, theme = 0) {
  const colours = design.themes[theme] ?? design.themes[0];
  const body = design.draw(fieldValues(design, values), qr, style, colours);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${design.width} ${design.height}" width="${design.width}" height="${design.height}">${body}</svg>`;
}
