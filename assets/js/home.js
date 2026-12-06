// Landing page: the live QR maker in the hero and the poster studio (same code as the generator pages), and the
// demo QR code.
import { encodeText } from './lib/qr/encoder.js?v=2853330039';
import { toSvg } from './lib/qr/render.js?v=2853330039';
import { initCreate } from './app/create.js?v=2853330039';
import { initPoster } from './app/poster.js?v=2853330039';

initCreate();
initPoster();

// The link field starts filled so a code shows straight away; the first click selects it, ready to paste over.
const demo = document.querySelector('[data-demo-value]');
demo?.addEventListener('focus', () => {
  if (demo.value === demo.defaultValue) demo.select();
});

for (const box of document.querySelectorAll('[data-demo-qr]')) {
  const qr = encodeText(box.dataset.demoQr, { ecc: 'Q' });
  // toSvg only emits validated colours and numbers, so this markup is safe to insert.
  box.innerHTML = toSvg(qr, { dark: '#16181c', light: '#ffffff', shape: 'rounded', eyes: 'rounded', margin: 1 });
}

// Scatter the background posters differently on every visit: shuffle which poster sits in which slot, and give
// each its own tilt and drift timing. Custom properties set through the CSSOM are allowed by the page's CSP.
const scatter = document.querySelector('[data-shuffle]');
if (scatter) {
  const posters = [...scatter.children];
  for (let i = posters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [posters[i], posters[j]] = [posters[j], posters[i]];
  }
  const between = (min, max) => min + Math.random() * (max - min);
  for (const poster of posters) {
    poster.style.setProperty('--r', `${between(-15, 15).toFixed(1)}deg`);
    poster.style.setProperty('--t', `${between(7, 12).toFixed(1)}s`);
    poster.style.setProperty('--d', `${between(-8, 0).toFixed(1)}s`);
    scatter.append(poster);
  }
}
