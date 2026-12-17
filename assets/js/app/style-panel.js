// "Style the code": ready-made styles, and the Colours, Shape, Logo and Frame tabs. Same choices as the apps' Style
// Studio. It owns the style; create.js asks for it with read() and redraws when the panel's controls change.
import { encodeText } from '../lib/qr/encoder.js?v=9eb2779504';
import { EyeShapes, Fills, Plates, Shapes, dotsPath, eyeBallPath, eyeFramePath } from '../lib/qr/render.js?v=9eb2779504';
import { Frames, toFramedSvg } from '../lib/qr/frame.js?v=9eb2779504';
import { READY_STYLES } from '../lib/qr/styles.js?v=9eb2779504';
import { iconNames, iconShapes } from '../lib/icons.js?v=9eb2779504';
import { pictureToLogo } from '../lib/raster.js?v=9eb2779504';
import { $, $$, el } from '../lib/dom.js?v=9eb2779504';

const LOGO_LABELS = {
  link: 'Link', wifi: 'Wi-Fi', person: 'Person', chat: 'Chat', camera: 'Camera', mail: 'Mail', phone: 'Phone', place: 'Place',
  calendar: 'Calendar', star: 'Star', heart: 'Heart', cafe: 'Café', shop: 'Shop', food: 'Food', music: 'Music', globe: 'Globe',
};
const LABELS = {
  solid: 'One colour', linear: 'Diagonal blend', radial: 'Centre blend', dots: 'Circles', leaf: 'Leaf', none: 'None',
  square: 'Square', rounded: 'Rounded', circle: 'Circle', diamond: 'Diamonds', badge: 'Badge', banner: 'Banner', card: 'Card',
  outline: 'Outline', bubble: 'Bubble',
};

// --- little pictures for the buttons. All markup here comes from constants in this repo. -----------

const svg = (box, body) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`;
const PATTERN = ['11010', '11101', '00111', '10110', '11011'];
const sample = encodeText('winkleqr.com', { ecc: 'M' });

const pictures = {
  fill(value) {
    const id = `wq-pick-${value}`;
    const stops = '<stop stop-color="#14b8a4"/><stop offset="1" stop-color="#1e3a8a"/>';
    const defs = { linear: `<linearGradient id="${id}" x2="1" y2="1">${stops}</linearGradient>`, radial: `<radialGradient id="${id}">${stops}</radialGradient>` }[value];
    return svg(24, `${defs ? `<defs>${defs}</defs>` : ''}<rect x="2" y="2" width="20" height="20" rx="6" fill="${defs ? `url(#${id})` : 'currentColor'}"/>`);
  },
  shape: (value) => svg(5, `<path fill="currentColor" d="${dotsPath(5, (x, y) => PATTERN[y]?.[x] === '1', value)}"/>`),
  eyeFrame: (value) => svg(7, `<path fill="currentColor" fill-rule="evenodd" d="${eyeFramePath(0, 0, value)}"/>`),
  eyeBall: (value) => svg(5, `<path fill="currentColor" d="${eyeBallPath(1, 1, value)}"/>`),
  logo: (value) => (value === 'none' ? noneMark : svg(24, iconShapes(value))),
  plate(value) {
    const shape = value === 'rounded' ? '<rect x="2" y="2" width="20" height="20" rx="4.5"' : '<circle cx="12" cy="12" r="10"';
    const solid = value === 'badge';
    const heart = `<g transform="translate(6 6) scale(.5)">${iconShapes('heart', solid ? 'var(--card)' : 'currentColor')}</g>`;
    return svg(24, `${shape} ${solid ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.5"'}/>${heart}`);
  },
  frame: (value) => (value === 'none' ? noneMark : toFramedSvg(sample, { frame: value, caption: 'Scan me', margin: 2 })),
};
const noneMark = svg(24, '<path d="M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM6 18L18 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');

const CHOICES = {
  fill: Fills, shape: Shapes, eyeFrame: EyeShapes, eyeBall: EyeShapes, plate: Plates, frame: Frames,
  logo: ['none', ...iconNames.filter((name) => LOGO_LABELS[name])],
};

function buildPicks(box) {
  const name = box.dataset.picks;
  CHOICES[name].forEach((value, i) => {
    const label = (name === 'logo' && LOGO_LABELS[value]) || LABELS[value];
    const face = el('span', { class: 'face', 'aria-hidden': 'true' });
    face.innerHTML = pictures[name](value);
    box.append(el('label', { class: 'pick', title: label },
      el('input', { type: 'radio', name, value, checked: i === 0 }), face, el('span', { class: 'pick-name', text: label })));
  });
}

/** @returns {{read: () => object, modeChanged: () => void, note: (message: string) => void}} */
export function initStylePanel(studio) {
  for (const box of $$('[data-picks]', studio)) buildPicks(box);
  const input = (name) => $(`[name="${name}"]`, studio);
  const picked = (name) => $(`[name="${name}"]:checked`, studio)?.value;
  const pick = (name, value) => { const radio = $(`[name="${name}"][value="${value}"]`, studio); if (radio) radio.checked = true; };
  const note = $('#logo-note', studio);
  let picture = null; // the visitor's own logo, as a small PNG data URL

  function read() {
    const logo = picked('logo');
    return {
      shape: picked('shape'),
      eyeFrame: picked('eyeFrame'),
      eyeBall: picked('eyeBall'),
      fill: picked('fill'),
      dark: input('dark').value,
      dark2: input('dark2').value,
      eyeColour: input('eyesOwn').checked ? input('eyeColour').value : null,
      light: input('transparent').checked ? 'transparent' : input('light').value,
      logo: logo === 'none' ? null : logo === 'picture' ? picture : logo,
      plate: picked('plate'),
      frame: picked('frame'),
      frameColour: input('frameColour').value,
      caption: input('caption').value,
    };
  }

  // ---- ready-made styles: each sets the controls, and lights up while they still match ----
  const ready = $('#ready-styles', studio);
  const tiles = READY_STYLES.map(({ name, style }) => {
    const face = el('span', { class: 'face', 'aria-hidden': 'true' });
    face.innerHTML = toFramedSvg(sample, { ...style, caption: 'Scan me', margin: 2 });
    const tile = el('button', { type: 'button', class: 'ready', 'aria-pressed': 'false', onclick: () => apply(style) }, face, el('span', { text: name }));
    ready.append(tile);
    return { style, tile };
  });

  function apply(style) {
    for (const name of ['shape', 'eyeFrame', 'eyeBall', 'fill', 'frame']) pick(name, style[name]);
    for (const name of ['dark', 'light', 'frameColour']) input(name).value = style[name];
    if (style.fill !== 'solid') input('dark2').value = style.dark2;
    input('transparent').checked = false;
    input('eyesOwn').checked = Boolean(style.eyeColour);
    if (style.eyeColour) input('eyeColour').value = style.eyeColour;
    studio.dispatchEvent(new Event('change'));
  }

  /** Settings that do nothing (a frame colour without a frame) are ignored when comparing. */
  const signature = (s) => JSON.stringify([
    s.shape, s.eyeFrame, s.eyeBall, s.fill, s.dark, s.fill === 'solid' ? '' : s.dark2, s.eyeColour, s.light, s.frame, s.frame === 'none' ? '' : s.frameColour,
  ]);

  function refresh() {
    const now = read();
    for (const { style, tile } of tiles) tile.setAttribute('aria-pressed', String(signature(style) === signature(now)));
    const visible = { gradient: now.fill !== 'solid', eyes: now.eyeColour !== null, logo: now.logo !== null, frame: now.frame !== 'none' };
    for (const part of $$('[data-when]', studio)) part.hidden = !visible[part.dataset.when];
    input('light').disabled = now.light === 'transparent';
  }
  studio.addEventListener('input', refresh);
  studio.addEventListener('change', refresh);

  // ---- your own picture as the logo ----
  const file = $('#logo-file', studio);
  file.addEventListener('change', async (event) => {
    event.stopPropagation(); // nothing to redraw until the picture has been read
    const [chosen] = file.files;
    file.value = ''; // so choosing the same file again still counts
    if (!chosen) return;
    try {
      picture = await pictureToLogo(chosen);
    } catch {
      note.textContent = 'That file could not be read as a picture. Try a PNG or a JPEG.';
      return;
    }
    let option = $('[name="logo"][value="picture"]', studio)?.closest('label');
    if (!option) {
      option = el('label', { class: 'pick', title: 'Your picture' },
        el('input', { type: 'radio', name: 'logo', value: 'picture' }), el('span', { class: 'face', 'aria-hidden': 'true' }), el('span', { class: 'pick-name', text: 'Yours' }));
      $('[data-picks="logo"]', studio).firstElementChild.after(option);
    }
    $('.face', option).replaceChildren(el('img', { src: picture, alt: '' }));
    pick('logo', 'picture');
    note.textContent = 'Your picture stays on this device.';
    studio.dispatchEvent(new Event('change'));
  });

  // ---- tabs, with the usual arrow keys ----
  const tabs = $$('[role="tab"]', studio);
  function open(tab, focus = false) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => open(tab));
    tab.addEventListener('keydown', (event) => {
      const shown = tabs.filter((t) => !t.hidden);
      const at = shown.indexOf(tab);
      const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: shown.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      open(shown.at(next % shown.length), true);
    });
  }

  refresh();
  return {
    read,
    /** Posters have no frame tab, so never leave it open there. */
    modeChanged() { if (tabs.some((t) => t.hidden && t.getAttribute('aria-selected') === 'true')) open(tabs[0]); },
    note(message) { note.textContent = message; },
  };
}
