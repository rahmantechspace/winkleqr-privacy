// Reads a links page back out of the part of the address after the #, and turns each link into a safe address to open.
// The opposite of linksPage() in lib/payload/encode.js. Nothing here touches the page; links-page.js draws it.
import { SITES, THEMES, MAX_LINKS } from './sites.js?v=2f1216a800';
import { hasScheme } from '../payload/encode.js?v=2f1216a800';

/**
 * @returns {{ title: string, about: string, colour: string, links: ReturnType<typeof resolveLink>[] } | null}
 * null when the address holds no page, or one from a newer version than this page understands.
 */
export function parseLinksPage(hash) {
  const parts = String(hash ?? '').replace(/^#/, '').split('~').map(readField);
  if (parts[0] !== '1' || !parts[1]) return null;
  const [, title, about, theme, ...rest] = parts;
  const links = [];
  for (let i = 0; i + 1 < rest.length && links.length < MAX_LINKS; i += 3) {
    const link = resolveLink(rest[i], rest[i + 1], rest[i + 2] ?? '');
    if (link) links.push(link);
  }
  return { title, about: about ?? '', colour: themeColour(theme), links };
}

function readField(field) {
  try {
    return decodeURIComponent(field.replace(/\+/g, ' '));
  } catch {
    return '';
  }
}

export function themeColour(theme) {
  if (/^\d$/.test(theme ?? '') && THEMES[Number(theme)]) return THEMES[Number(theme)].colour;
  if (/^[0-9a-f]{6}$/i.test(theme ?? '')) return `#${theme.toLowerCase()}`;
  return THEMES[0].colour;
}

const onHost = (host, hosts) => hosts.some((h) => host === h || host.endsWith(`.${h}`));

/**
 * One link as the page shows it: which icon, what name, the small caption, and where it goes. Only http(s), mailto
 * and tel addresses are ever opened. A pasted link that is not on the site it claims shows as a plain website with its
 * real address, so a code cannot dress up a stranger's page as Instagram.
 */
export function resolveLink(key, value, caption) {
  const site = Object.hasOwn(SITES, key) ? key : 'web';
  const v = String(value ?? '').trim();
  if (!v) return null;
  const made = (icon, href, host = '') => ({
    site: icon, name: icon === 'web' ? host || 'Website' : SITES[icon].name, caption: caption ?? '', href, host,
  });

  if (site === 'wa') return /^\d{6,15}$/.test(v) ? made('wa', `https://wa.me/${v}`) : null;
  if (site === 'ph') return /^\+?[\d*#]{3,20}$/.test(v) ? made('ph', `tel:${v}`) : null;
  if (site === 'em') return /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(v) ? made('em', `mailto:${v}`) : null;

  const { pattern, hosts } = SITES[site];
  if (pattern && !v.includes('/') && !v.includes(':')) return made(site, pattern.replace('{u}', encodeURIComponent(v)));

  let address;
  try {
    address = new URL(hasScheme(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  if (address.protocol !== 'https:' && address.protocol !== 'http:') return null;
  const host = address.hostname.replace(/^www\./, '');
  if (site === 'web' || !onHost(address.hostname, hosts)) return made('web', address.href, host);
  return made(site, address.href, host);
}

/** White on the page colour when it is readable at heading size (3:1), else near-black. */
export function inkOn(colour) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(colour.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05) >= 3 ? '#ffffff' : '#16181c';
}
