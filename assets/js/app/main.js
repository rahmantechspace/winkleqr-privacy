// Entry point for /app/: tab switching, then each panel sets itself up.
import { $$ } from '../lib/dom.js';
import { initCreate } from './create.js';
import { initScan } from './scan.js';

const panels = { create: initCreate, scan: initScan };
const started = new Set();
const listeners = new Map();

function show(name, { focus = false } = {}) {
  if (!(name in panels)) name = 'create';
  for (const tab of $$('[role="tab"]')) {
    const selected = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
  }
  if (!started.has(name)) {
    started.add(name);
    listeners.set(name, panels[name]());
  }
  for (const [panel, api] of listeners) api?.onVisibilityChange?.(panel === name);
  if (location.hash.slice(1) !== name) history.replaceState(null, '', `#${name}`);
}

for (const tab of $$('[role="tab"]')) {
  tab.addEventListener('click', () => show(tab.dataset.tab));
  // Arrow keys move between tabs, as the WAI-ARIA tabs pattern expects.
  tab.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const tabs = $$('[role="tab"]');
    const next = tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    show(next.dataset.tab, { focus: true });
  });
}

window.addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));
