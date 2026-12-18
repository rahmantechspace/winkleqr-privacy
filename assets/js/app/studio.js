// The studio: one form, one preview. Type what goes in the code (create.js), pick a look, either "Just the code" or
// a poster design (poster.js), and download it. This file shows the options and download that suit the look.
// Links with data-open-mode="poster" (or a #poster address) open it on a poster.
import { initCreate } from './create.js?v=2f1216a800';
import { initStylePanel } from './style-panel.js?v=2f1216a800';
import { initPoster } from './poster.js?v=2f1216a800';
import { $, $$ } from '../lib/dom.js?v=2f1216a800';

export function initStudio() {
  const studio = $('#panel-create');
  if (!studio) return;

  function setMode(mode) {
    studio.dataset.mode = mode;
    for (const part of $$('[data-for]', studio)) part.hidden = part.dataset.for !== mode;
    style.modeChanged();
  }

  const style = initStylePanel(studio);
  initCreate(style);
  const poster = initPoster({ onLook: setMode });
  for (const link of $$('[data-open-mode]')) {
    link.addEventListener('click', (event) => {
      // Handle the scroll here so the browser's own jump to the anchor doesn't fight it.
      event.preventDefault();
      if (link.dataset.openMode === 'poster') poster.showPoster();
      studio.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', link.dataset.openMode === 'poster' ? '#poster' : '#make');
    });
  }
  if (location.hash === '#poster') {
    poster.showPoster();
    studio.scrollIntoView({ block: 'start' });
  }
}
