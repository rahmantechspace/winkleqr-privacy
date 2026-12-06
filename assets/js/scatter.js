// Blurred poster designs drifting in the page margins, as a soft background on every page.
// Fills each [data-scatter="N"] element with N posters, alternating left and right margins, spread down its height,
// in a random order and tilt on every visit. Purely decorative: the containers are aria-hidden and the images have
// empty alt text. Custom properties set through the CSSOM are allowed by the pages' CSP (no style attributes).

const POSTERS = [
  ['SOCIAL_FOLLOW_SUNSET', 420, 420],
  ['BIZ_CARD_BRAND', 420, 420],
  ['FUN_SCAN_HERE_CITRUS', 336, 420],
  ['MENU_BISTRO_PAPER', 297, 420],
  ['WIFI_GUEST_MINT', 297, 420],
  ['EVENT_WEDDING_BLUSH', 297, 420],
];

const between = (min, max) => min + Math.random() * (max - min);

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

let deck = [];
/** Deals posters so neighbouring sections do not repeat the same design. */
function nextPoster() {
  if (!deck.length) deck = shuffled(POSTERS);
  return deck.pop();
}

function fill(box) {
  const count = Number(box.dataset.scatter) || 4;
  const start = Math.random() < 0.5 ? 0 : 1;
  for (let i = 0; i < count; i++) {
    const [name, width, height] = nextPoster();
    const img = document.createElement('img');
    img.src = new URL(`../../img/posters/${name}.png`, import.meta.url).href;
    img.alt = '';
    img.width = width;
    img.height = height;
    img.decoding = 'async';
    img.loading = 'lazy';
    img.className = (i + start) % 2 ? 'r' : 'l';
    // Spread evenly down the box, with a little jitter so it never looks like a grid.
    const band = 100 / count;
    img.style.setProperty('--y', `${(i * band + between(band * 0.1, band * 0.45)).toFixed(1)}%`);
    img.style.setProperty('--w', `${Math.round(between(120, 160))}px`);
    img.style.setProperty('--r', `${between(-15, 15).toFixed(1)}deg`);
    img.style.setProperty('--t', `${between(8, 13).toFixed(1)}s`);
    img.style.setProperty('--d', `${between(-10, 0).toFixed(1)}s`);
    box.append(img);
  }
}

for (const box of document.querySelectorAll('[data-scatter]')) {
  // If the stylesheet that sizes and blurs the posters has not loaded (a stale cached copy, say), add nothing:
  // unstyled, they would be full-size images in the middle of the page.
  if (!['absolute', 'fixed'].includes(getComputedStyle(box).position)) continue;
  fill(box);
}
