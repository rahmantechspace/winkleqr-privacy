// Wires every [data-theme-toggle] button to flip between light and dark and remember the choice.

const STORAGE_KEY = 'winkle-theme';
const root = document.documentElement;

const current = () => (root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

function paint(button) {
  const dark = current() === 'dark';
  button.textContent = dark ? '☀️' : '🌙';
  button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
}

for (const button of document.querySelectorAll('[data-theme-toggle]')) {
  paint(button);
  button.addEventListener('click', () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* not persisted, still applied */ }
    document.querySelectorAll('[data-theme-toggle]').forEach(paint);
    root.dispatchEvent(new CustomEvent('themechange', { detail: next }));
  });
}
