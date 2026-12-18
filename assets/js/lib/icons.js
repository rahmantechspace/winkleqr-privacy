// One icon set, drawn for this site on a 24 x 24 grid: the type buttons use it, and so do the logos in the middle of a
// code. Generic marks only, like the apps: no third-party brand logos (people can add their own picture instead).
// `line` is stroked, `solid` is filled. scripts/build.mjs copies icons into the partials wherever {{icon:name}} appears.

const ICONS = {
  link: { line: 'M10 14a4.5 4.5 0 0 0 6.4 0l3.3-3.3a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.3 3.3a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3' },
  text: { line: 'M4 6h16M4 12h16M4 18h10' },
  wifi: { line: 'M2.5 9.5a13.5 13.5 0 0 1 19 0M6 13.2a8.5 8.5 0 0 1 12 0M9.4 16.7a3.7 3.7 0 0 1 5.2 0', solid: 'M12 18.4a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3z' },
  person: { line: 'M12 3.5a4.2 4.2 0 1 0 0 8.4a4.2 4.2 0 0 0 0-8.4zM4 20.5c.6-3.8 3.9-5.6 8-5.6s7.4 1.8 8 5.6' },
  chat: { line: 'M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5zM8.5 10.3h7M8.5 13.7h4.5' },
  camera: { line: 'M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5zM12 8.2a3.8 3.8 0 1 0 0 7.6a3.8 3.8 0 0 0 0-7.6z', solid: 'M16.9 5.9a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 0 0 0-2.4z' },
  people: { line: 'M9 4.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7zM2.5 19.5c.4-3.3 3-5 6.5-5s6.1 1.7 6.5 5M15.5 4.8a3.5 3.5 0 0 1 0 6.4M17.8 14.9c2.1.7 3.4 2.2 3.7 4.6' },
  mail: { line: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.8 7.5L12 13.2l8.2-5.7' },
  sms: { line: 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4.5 3.8V17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', solid: 'M8 9.3a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 0 0 0-2.4zM12 9.3a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 0 0 0-2.4zM16 9.3a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 0 0 0-2.4z' },
  phone: { line: 'M6 3.5h3l1.6 4.3L8.4 9.6a12 12 0 0 0 6 6l1.8-2.2 4.3 1.6v3a2.5 2.5 0 0 1-2.7 2.5A15.5 15.5 0 0 1 3.5 6.2A2.5 2.5 0 0 1 6 3.5z' },
  place: { line: 'M12 2.8a7 7 0 0 0-7 7c0 5 7 11.4 7 11.4s7-6.4 7-11.4a7 7 0 0 0-7-7zM12 7.3a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z' },
  calendar: { line: 'M5.5 5h13a2 2 0 0 1 2 2v11.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 2.8V6.5M16 2.8V6.5' },
  star: { solid: 'M12 2.3l2.95 6.2 6.75.9-4.95 4.7 1.25 6.75L12 17.55l-6 3.3 1.25-6.75L2.3 9.4l6.75-.9z' },
  heart: { solid: 'M12 21C6 16.8 2.5 13.2 2.5 8.8C2.5 5.9 4.7 3.6 7.4 3.6C9.3 3.6 11 4.6 12 6.2C13 4.6 14.7 3.6 16.6 3.6C19.3 3.6 21.5 5.9 21.5 8.8C21.5 13.2 18 16.8 12 21z' },
  cafe: { line: 'M4 8h12.5v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16.5 9.5h1.7a2.7 2.7 0 0 1 0 5.4h-1.7M8 2.5v2.5M12.3 2.5v2.5' },
  shop: { line: 'M4.5 11v9.5h15V11M3 9.5L5 3.5h14l2 6a3 3 0 0 1-6 0a3 3 0 0 1-6 0a3 3 0 0 1-6 0zM10 20.5V15h4v5.5' },
  food: { line: 'M7.5 2.8v18.4M4.5 2.8v4.7a3 3 0 0 0 6 0V2.8M17 21.2V2.8c-2.5 1.2-3.5 4-3.5 7.2 0 2 1 3.3 3.5 3.5' },
  music: { line: 'M9 17.5V5l11-2v12.5', solid: 'M6.3 14.5a3 3 0 1 0 0 6a3 3 0 0 0 0-6zM17.3 12.5a3 3 0 1 0 0 6a3 3 0 0 0 0-6z' },
  links: { line: 'M9.5 6h10.5M9.5 12h10.5M9.5 18h10.5', solid: 'M5 4.6a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 0 0 0-2.8zM5 10.6a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 0 0 0-2.8zM5 16.6a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 0 0 0-2.8z' },
  globe: { line: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18' },
};

export const iconNames = Object.freeze(Object.keys(ICONS));

/** The marks of an icon in its 24 x 24 space. `colour` must already be a validated colour or `currentColor`. */
export function iconShapes(name, colour = 'currentColor', stroke = 2) {
  const icon = ICONS[name];
  if (!icon) return '';
  return (
    (icon.line ? `<path d="${icon.line}" fill="none" stroke="${colour}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
    (icon.solid ? `<path d="${icon.solid}" fill="${colour}"/>` : '')
  );
}

/** A decorative inline icon for buttons and labels. */
export const iconSvg = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${iconShapes(name, 'currentColor', 1.8)}</svg>`;
