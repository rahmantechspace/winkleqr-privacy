// Small DOM helpers. Everything that shows scanned or typed text goes through textContent, never innerHTML.

/**
 * Builds an element. `attrs` keys starting with "on" become listeners; `text` sets textContent.
 * Children may be nodes, strings, or falsy (skipped), so optional pieces read naturally.
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child || child === 0) node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Saves a Blob as a file without any network request. */
export function downloadBlob(blob, filename) {
  const href = URL.createObjectURL(blob);
  const link = el('a', { href, download: filename, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Older browsers, or clipboard permission refused: fall back to a hidden textarea.
    const area = el('textarea', { 'aria-hidden': 'true', class: 'visually-hidden' });
    area.value = value;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

/** Speaks a short status to screen readers and shows it in the page's toast, if there is one. */
export function announce(message) {
  const live = document.getElementById('announcer');
  if (!live) return;
  live.textContent = '';
  requestAnimationFrame(() => {
    live.textContent = message;
  });
  live.classList.add('show');
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => live.classList.remove('show'), 2400);
}

/** Debounces `fn` so typing does not re-encode on every keystroke. */
export function debounce(fn, ms = 120) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
