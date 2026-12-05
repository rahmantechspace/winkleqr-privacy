// Landing page: draws the demo QR code with the same encoder the web app uses.
import { encodeText } from './lib/qr/encoder.js';
import { toSvg } from './lib/qr/render.js';

for (const box of document.querySelectorAll('[data-demo-qr]')) {
  const qr = encodeText(box.dataset.demoQr, { ecc: 'Q' });
  // toSvg only emits validated colours and numbers, so this markup is safe to insert.
  box.innerHTML = toSvg(qr, { dark: '#16181c', light: '#ffffff', shape: 'rounded', eyes: 'rounded', margin: 1 });
}
