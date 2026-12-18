// The sites a links page knows: short key (what goes in the code), name, colour, how a bare username becomes a link,
// and which hosts a pasted link may point to. Shared by the encoder, the editor and the page that shows the links.
// The same table is in docs/CODE-TYPES.md and in both apps: change the keys or patterns in all of them.
//
// Icons are drawn here, on a 24 x 24 grid: the site's colour with a simple white mark, not the company's logo.

/** `{u}` in a pattern is the username. `hosts` are the domains a pasted link must belong to, or it shows as a website. */
export const SITES = Object.freeze({
  web: { name: 'Website', colour: '#475467', hint: 'example.com' },
  ig: { name: 'Instagram', colour: '#d62976', pattern: 'https://www.instagram.com/{u}', hosts: ['instagram.com'], hint: '@yourname' },
  yt: { name: 'YouTube', colour: '#ff0000', pattern: 'https://www.youtube.com/@{u}', hosts: ['youtube.com', 'youtu.be'], hint: '@yourchannel' },
  fb: { name: 'Facebook', colour: '#1877f2', pattern: 'https://www.facebook.com/{u}', hosts: ['facebook.com', 'fb.com', 'fb.me'], hint: 'yourpage' },
  wa: { name: 'WhatsApp', colour: '#1fa855', hint: '+91 98765 43210' },
  x: { name: 'X', colour: '#000000', pattern: 'https://x.com/{u}', hosts: ['x.com', 'twitter.com'], hint: '@yourname' },
  li: { name: 'LinkedIn', colour: '#0a66c2', pattern: 'https://www.linkedin.com/in/{u}', hosts: ['linkedin.com'], hint: 'your-name or a link' },
  tt: { name: 'TikTok', colour: '#000000', pattern: 'https://www.tiktok.com/@{u}', hosts: ['tiktok.com'], hint: '@yourname' },
  th: { name: 'Threads', colour: '#000000', pattern: 'https://www.threads.com/@{u}', hosts: ['threads.com', 'threads.net'], hint: '@yourname' },
  sc: { name: 'Snapchat', colour: '#fffc00', ink: '#000000', pattern: 'https://www.snapchat.com/add/{u}', hosts: ['snapchat.com'], hint: 'yourname' },
  tg: { name: 'Telegram', colour: '#229ed9', pattern: 'https://t.me/{u}', hosts: ['t.me', 'telegram.me'], hint: '@yourname' },
  gh: { name: 'GitHub', colour: '#24292f', pattern: 'https://github.com/{u}', hosts: ['github.com'], hint: 'yourname' },
  pi: { name: 'Pinterest', colour: '#e60023', pattern: 'https://www.pinterest.com/{u}', hosts: ['pinterest.com', 'pin.it'], hint: 'yourname' },
  rd: { name: 'Reddit', colour: '#ff4500', pattern: 'https://www.reddit.com/user/{u}', hosts: ['reddit.com'], hint: 'yourname' },
  tw: { name: 'Twitch', colour: '#9146ff', pattern: 'https://www.twitch.tv/{u}', hosts: ['twitch.tv'], hint: 'yourname' },
  dc: { name: 'Discord', colour: '#5865f2', hosts: ['discord.gg', 'discord.com'], hint: 'discord.gg/yourinvite' },
  sp: { name: 'Spotify', colour: '#1db954', hosts: ['spotify.com', 'spotify.link'], hint: 'Link to your profile or playlist' },
  be: { name: 'Behance', colour: '#1769ff', pattern: 'https://www.behance.net/{u}', hosts: ['behance.net'], hint: 'yourname' },
  dr: { name: 'Dribbble', colour: '#ea4c89', pattern: 'https://dribbble.com/{u}', hosts: ['dribbble.com'], hint: 'yourname' },
  md: { name: 'Medium', colour: '#000000', pattern: 'https://medium.com/@{u}', hosts: ['medium.com'], hint: '@yourname' },
  em: { name: 'Email', colour: '#7a5af8', hint: 'you@example.com' },
  ph: { name: 'Phone', colour: '#15803d', hint: '+91 98765 43210' },
});

/** Sites in the order the editor offers them. */
export const SITE_KEYS = Object.freeze(Object.keys(SITES));

/** Ready-made page colours, by the digit that goes in the code. Any other colour goes in as six hex digits. */
export const THEMES = Object.freeze([
  { name: 'Blue', colour: '#527ac9' },
  { name: 'Ink', colour: '#1f2328' },
  { name: 'Rose', colour: '#c2416b' },
  { name: 'Green', colour: '#2f8f5b' },
  { name: 'Violet', colour: '#7a5af8' },
  { name: 'Sunset', colour: '#d9622b' },
]);

export const MAX_LINKS = 8;

// White marks on the site's colour. Letters are drawn as paths so they look the same on every phone.
const MARKS = {
  web: { line: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM4 12h16M12 4c4 4.4 4 11.6 0 16M12 4c-4 4.4-4 11.6 0 16' },
  ig: { line: 'M8.5 5.5h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z', solid: 'M15.9 7.2a.9.9 0 1 0 0 1.8a.9.9 0 0 0 0-1.8z' },
  yt: { solid: 'M10 8.3v7.4l6.2-3.7z' },
  fb: { line: 'M14.8 6.5h-1.6a2.4 2.4 0 0 0-2.4 2.4V19M9 12h5.4' },
  wa: { line: 'M12 5.2a6.8 6.8 0 0 0-5.9 10.2L5.2 18.8l3.5-.9A6.8 6.8 0 1 0 12 5.2z', solid: 'M9.6 9.2c.3-.4.8-.4 1 0l.6 1.3c.1.3 0 .5-.2.7l-.4.4c.5 1 1.3 1.8 2.3 2.3l.4-.4c.2-.2.5-.3.7-.2l1.3.6c.4.2.4.7 0 1-.6.6-1.5.8-2.3.4a7 7 0 0 1-3.8-3.8c-.4-.8-.2-1.7.4-2.3z' },
  x: { line: 'M7 6.5l10 11M17 6.5l-10 11' },
  li: { line: 'M8 11v6M12 17v-6M12 13.4a2.4 2.4 0 0 1 4.8 0V17', solid: 'M8 7a1.1 1.1 0 1 0 0 2.2A1.1 1.1 0 0 0 8 7z' },
  tt: { line: 'M13 5.5v9.2a2.8 2.8 0 1 1-2.8-2.8M13 5.5c.4 2 1.8 3.4 4 3.6' },
  th: { line: 'M15.6 11.3c-.4-2.3-1.9-3.5-3.9-3.5c-2.6 0-4.1 2-4.1 4.4c0 2.5 1.6 4.3 4.3 4.3c2.2 0 3.9-1.2 3.9-3c0-1.6-1.4-2.4-3.2-2.4c-1.5 0-2.5.7-2.5 1.7c0 .9.8 1.5 1.9 1.5c1.7 0 2.4-1.4 2.4-3.5' },
  sc: { line: 'M12 5.5c-2.3 0-3.8 1.7-3.8 4v1.6l-1.4.5c.4.9 1.2 1.2 1.6 1.4c-.5 1.4-1.6 2.4-2.9 2.8c.6.6 1.5.8 2.4.9l.4 1.1c1 0 1.8.7 3.7.7s2.7-.7 3.7-.7l.4-1.1c.9-.1 1.8-.3 2.4-.9c-1.3-.4-2.4-1.4-2.9-2.8c.4-.2 1.2-.5 1.6-1.4l-1.4-.5V9.5c0-2.3-1.5-4-3.8-4z' },
  tg: { line: 'M5.5 11.6l12-4.6l-2.2 10.4l-3.9-3l-2 1.9v-3.1l5.3-4.6l-6.4 3.9z' },
  gh: { line: 'M9.5 8.5L6 12l3.5 3.5M14.5 8.5L18 12l-3.5 3.5' },
  pi: { line: 'M10.4 18.5l1.6-7M10 14.2c.6.6 1.4.8 2.2.8c2.3 0 3.8-1.8 3.8-4.1c0-2.4-1.9-4.1-4.3-4.1c-2.6 0-4.4 1.9-4.4 4.1c0 .9.3 1.7.9 2.2' },
  rd: { line: 'M12 10c-3.3 0-6 1.7-6 3.9s2.7 3.9 6 3.9s6-1.7 6-3.9s-2.7-3.9-6-3.9zM12 10l1-4l3 .7M9.8 15.4c1.3.8 3.1.8 4.4 0', solid: 'M17.3 5.5a1.1 1.1 0 1 0 0 2.2a1.1 1.1 0 0 0 0-2.2zM9.6 12.4a.9.9 0 1 0 0 1.8a.9.9 0 0 0 0-1.8zM14.4 12.4a.9.9 0 1 0 0 1.8a.9.9 0 0 0 0-1.8z' },
  tw: { line: 'M7 5.5h11v7.5l-3 3h-3l-2.5 2.5V16H7zM11 9v3M15 9v3' },
  dc: { line: 'M8.6 7.3C7.2 7.6 6.1 8.2 6.1 8.2C4.8 10.6 4.4 13 4.6 15.4c1.2.9 2.5 1.5 3.6 1.8l.8-1.3M15.4 7.3c1.4.3 2.5.9 2.5.9c1.3 2.4 1.7 4.8 1.5 7.2c-1.2.9-2.5 1.5-3.6 1.8l-.8-1.3M8.3 15.4c2.4 1.1 5 1.1 7.4 0M9 8.6c2-.6 4-.6 6 0', solid: 'M9.7 11.4a1.2 1.3 0 1 0 0 2.6a1.2 1.3 0 0 0 0-2.6zM14.3 11.4a1.2 1.3 0 1 0 0 2.6a1.2 1.3 0 0 0 0-2.6z' },
  sp: { line: 'M7 9.5c3.5-1 7.3-.7 10.3 1M7.6 12.6c2.8-.8 5.8-.5 8.2.9M8.2 15.5c2.1-.6 4.3-.4 6.1.6' },
  be: { line: 'M5.5 8h3.3a1.9 1.9 0 0 1 0 3.8H5.5zM5.5 11.8h3.8a2.1 2.1 0 0 1 0 4.2H5.5zM5.5 8v8M13.5 13.2h5c0-1.6-1-2.8-2.5-2.8s-2.5 1.2-2.5 2.8s1 2.8 2.5 2.8c1 0 1.8-.4 2.2-1.1M14 8h4' },
  dr: { line: 'M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13zM9 6.3c3 3.4 5.2 7.8 6.1 11.4M5.7 10.4c3.6.5 8.3-.3 11.4-2.7M8.2 17.4c1.6-3.2 5-5.2 10.1-4.6' },
  md: { solid: 'M8 8.2a3.8 3.8 0 1 0 0 7.6a3.8 3.8 0 0 0 0-7.6zM14.3 8.4c1 0 1.8 1.6 1.8 3.6s-.8 3.6-1.8 3.6s-1.8-1.6-1.8-3.6s.8-3.6 1.8-3.6zM17.9 8.9c.4 0 .7 1.4.7 3.1s-.3 3.1-.7 3.1s-.7-1.4-.7-3.1s.3-3.1.7-3.1z' },
  em: { line: 'M6.5 7.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM6 8.2l6 4.3l6-4.3' },
  ph: { line: 'M8.6 5.8h2l1 2.8l-1.4 1.2a8 8 0 0 0 4 4l1.2-1.4l2.8 1v2a1.7 1.7 0 0 1-1.8 1.7A10.4 10.4 0 0 1 6.9 7.6a1.7 1.7 0 0 1 1.7-1.8z' },
};

/** The icon of a site: a filled circle in its colour with its mark. Only built from the fixed table above. */
export function siteIcon(key, size = 40) {
  const site = SITES[key] ?? SITES.web;
  const mark = MARKS[key] ?? MARKS.web;
  const ink = site.ink ?? '#ffffff';
  return `<svg class="site-icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">` +
    `<circle cx="12" cy="12" r="12" fill="${site.colour}"/>` +
    (mark.line ? `<path d="${mark.line}" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
    (mark.solid ? `<path d="${mark.solid}" fill="${ink}"/>` : '') +
    '</svg>';
}
