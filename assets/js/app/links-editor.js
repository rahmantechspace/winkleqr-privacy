// The links page editor in the studio: a title, a note, a colour and up to eight rows of site + username + caption.
// Rows are added and removed here; create.js asks readLinksPage() for the text that goes in the code.
import { MAX_LINKS, SITES, SITE_KEYS, THEMES, siteIcon } from '../lib/links/sites.js?v=2f1216a800';
import { linksPage } from '../lib/payload/encode.js?v=2f1216a800';
import { $, $$ } from '../lib/dom.js?v=2f1216a800';

const STARTERS = ['ig', 'yt', 'wa'];

/** The page as typed, ready for linksPage(). */
export function readLinksForm(panel) {
  const own = $('input[name="lpTheme"]:checked', panel)?.value;
  return {
    title: $('[name="lpTitle"]', panel).value,
    about: $('[name="lpAbout"]', panel).value,
    theme: own === 'own' ? $('[name="lpColour"]', panel).value : Number(own ?? 0),
    links: $$('.lp-row', panel).map((row) => ({
      site: $('.lp-site', row).value,
      value: $('.lp-value', row).value,
      caption: $('.lp-caption', row).value,
    })),
  };
}

export const readLinksPage = (panel) => linksPage(readLinksForm(panel));

export function initLinksEditor(panel) {
  const list = $('#lp-links', panel);
  const add = $('#lp-add', panel);
  if (!list) return;

  // Colour swatches: the ready-made themes, then the colour picker as "own".
  const swatches = $('#lp-themes', panel);
  swatches.prepend(...THEMES.map((theme, i) => {
    const label = document.createElement('label');
    label.className = 'lp-swatch';
    label.title = theme.name;
    label.innerHTML = `<input type="radio" name="lpTheme" value="${i}"${i === 0 ? ' checked' : ''}><span class="visually-hidden">${theme.name}</span>`;
    // CSSOM is allowed by style-src 'self'; the colours are the fixed THEMES above.
    label.style.setProperty('--swatch', theme.colour);
    return label;
  }));

  const changed = () => {
    const rows = $$('.lp-row', list);
    add.disabled = rows.length >= MAX_LINKS;
    add.textContent = rows.length >= MAX_LINKS ? `Up to ${MAX_LINKS} links` : 'Add a link';
    rows.forEach((row, i) => {
      $('[data-move="up"]', row).disabled = i === 0;
      $('[data-move="down"]', row).disabled = i === rows.length - 1;
    });
    panel.dispatchEvent(new Event('input', { bubbles: true }));
  };

  function makeRow(site = 'web') {
    const row = document.createElement('li');
    row.className = 'lp-row';
    const options = SITE_KEYS.map((key) => `<option value="${key}">${SITES[key].name}</option>`).join('');
    row.innerHTML = `
      <span class="lp-icon"></span>
      <label class="field lp-pick">Site <select class="lp-site">${options}</select></label>
      <label class="field lp-grow">Username or link <input class="lp-value" type="text" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
      <label class="field lp-grow">Caption (optional) <input class="lp-caption" type="text" maxlength="40" autocomplete="off"></label>
      <div class="lp-tools">
        <button type="button" class="btn ghost small" data-move="up" aria-label="Move up">↑</button>
        <button type="button" class="btn ghost small" data-move="down" aria-label="Move down">↓</button>
        <button type="button" class="btn ghost small" data-remove aria-label="Remove this link">✕</button>
      </div>`;
    const select = $('.lp-site', row);
    select.value = site;
    const fit = () => {
      const key = select.value;
      $('.lp-icon', row).innerHTML = siteIcon(key, 36);
      const value = $('.lp-value', row);
      value.placeholder = SITES[key].hint;
      value.type = key === 'em' ? 'email' : key === 'wa' || key === 'ph' ? 'tel' : 'text';
      value.closest('label').firstChild.textContent =
        key === 'wa' || key === 'ph' ? 'Number with country code ' : key === 'em' ? 'Email address ' : SITES[key].pattern ? 'Username or link ' : 'Link ';
    };
    select.addEventListener('change', fit);
    fit();
    return row;
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    const row = button?.closest('.lp-row');
    if (!row) return;
    if (button.dataset.remove !== undefined) row.remove();
    else if (button.dataset.move === 'up' && row.previousElementSibling) row.previousElementSibling.before(row);
    else if (button.dataset.move === 'down' && row.nextElementSibling) row.nextElementSibling.after(row);
    changed();
  });

  add.addEventListener('click', () => {
    if ($$('.lp-row', list).length >= MAX_LINKS) return;
    const row = makeRow('web');
    list.append(row);
    $('.lp-site', row).focus();
    changed();
  });

  // Opens the page this code will show, from this site, so it can be checked before printing.
  $('#lp-preview', panel).addEventListener('click', () => {
    const text = readLinksPage(panel);
    if (text) window.open(`/l/${text.slice(text.indexOf('#'))}`, '_blank', 'noopener');
  });

  list.append(...STARTERS.map(makeRow));
  changed();
}
