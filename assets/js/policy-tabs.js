// Privacy page: shows one platform's policy at a time (#web, #android, #ios). Without JS all three stay visible.
const tabs = [...document.querySelectorAll('.policy-tabs [role="tab"]')];

function show(id) {
  if (!tabs.some((tab) => tab.hash === `#${id}`)) id = 'web';
  for (const tab of tabs) {
    const selected = tab.hash === `#${id}`;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.hash.slice(1)).hidden = !selected;
  }
}

for (const tab of tabs) {
  tab.addEventListener('click', (event) => {
    event.preventDefault();
    history.replaceState(null, '', tab.hash);
    show(tab.hash.slice(1));
  });
  // Arrow keys move between tabs, as the WAI-ARIA tabs pattern expects.
  tab.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    next.click();
    next.focus();
  });
}

window.addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));
