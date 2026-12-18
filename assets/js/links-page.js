// The page a links-page code opens: winkleqr.com/l/#1~title~... Everything is read from the address on this phone;
// the part after # is never sent to the website, and nothing is fetched or stored.
import { parseLinksPage, inkOn } from './lib/links/page.js?v=2f1216a800';
import { siteIcon } from './lib/links/sites.js?v=2f1216a800';

const $ = (id) => document.getElementById(id);

const arrow = '<svg class="links-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6l-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function show() {
  const main = document.querySelector('.links-page');
  const hasCode = location.hash.length > 1;
  const page = hasCode ? parseLinksPage(location.hash) : null;
  $('links-problem').hidden = !hasCode || Boolean(page);
  if (!page) {
    main.dataset.state = 'about';
    return;
  }

  main.dataset.state = 'page';
  // CSSOM custom properties are allowed by the page's style-src 'self'; the colour comes validated from themeColour().
  main.style.setProperty('--page', page.colour);
  main.style.setProperty('--page-ink', inkOn(page.colour));
  $('links-title').textContent = page.title;
  $('links-about').textContent = page.about;
  $('links-about').hidden = !page.about;
  document.title = `${page.title} | Links`;
  $('links-warning').hidden = false;

  const list = $('links-list');
  list.replaceChildren(...page.links.map((link) => {
    const item = document.createElement('li');
    const a = document.createElement('a');
    a.href = link.href;
    a.rel = 'noopener noreferrer';
    // The icon and arrow are fixed markup from sites.js; every typed word goes in through textContent.
    a.innerHTML = siteIcon(link.site, 44);
    const words = document.createElement('span');
    words.className = 'links-words';
    const name = document.createElement('b');
    name.textContent = link.name;
    words.append(name);
    if (link.caption) {
      const caption = document.createElement('small');
      caption.textContent = link.caption;
      words.append(caption);
    }
    a.append(words);
    a.insertAdjacentHTML('beforeend', arrow);
    item.append(a);
    return item;
  }));
}

show();
addEventListener('hashchange', show);
