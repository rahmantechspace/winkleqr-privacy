// The studio: one form, one preview. Type what goes in the code (create.js), pick a look, either "Just the code" or
// a poster design (poster.js), and download it. This file shows the options and download that suit the look.
// Links with data-open-mode="poster" (or a #poster address) open it on a poster.
import { initCreate } from './create.js?v=c61ab3e3bd';
import { initPoster } from './poster.js?v=c61ab3e3bd';
import { $, $$ } from '../lib/dom.js?v=c61ab3e3bd';

export function initStudio() {
  const studio = $('#panel-create');
  if (!studio) return;

  function setMode(mode) {
    studio.dataset.mode = mode;
    for (const part of $$('[data-for]', studio)) part.hidden = part.dataset.for !== mode;
  }

  initCreate();
  const poster = initPoster({ onLook: setMode });
  for (const link of $$('[data-open-mode]')) {
    link.addEventListener('click', () => {
      if (link.dataset.openMode === 'poster') poster.showPoster();
      studio.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  if (location.hash === '#poster') poster.showPoster();
}
