// Colour helpers for the QR designer: WCAG contrast, so a pale-on-pale design is caught before it is printed.

/** Relative luminance of #rgb / #rrggbb (WCAG 2.x). */
export function luminance(hex) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const channel = (i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * How likely a colour pair is to scan. Most camera apps expect dark modules on a light background and need
 * clear separation; inverted codes only work in some apps.
 * @param {string | string[]} inks The code's colour, or several (a gradient, coloured corners): the weakest one counts.
 * @returns {{level: 'good'|'warn'|'bad', message: string}}
 */
export function scanability(inks, light) {
  if (light === 'transparent') {
    return { level: 'warn', message: 'Transparent background: put it on something light so it scans.' };
  }
  const dark = [inks].flat().sort((a, b) => luminance(b) - luminance(a))[0];
  const ratio = contrastRatio(dark, light);
  if (luminance(dark) > luminance(light)) {
    return { level: 'bad', message: 'The code is lighter than its background. Many scanners will not read that.' };
  }
  if (ratio < 3) return { level: 'bad', message: `Contrast ${ratio.toFixed(1)}:1 is too low to scan reliably. Aim for 4:1 or more.` };
  if (ratio < 4.5) return { level: 'warn', message: `Contrast ${ratio.toFixed(1)}:1 should scan, but darker colours are safer in print.` };
  return { level: 'good', message: `Contrast ${ratio.toFixed(1)}:1, easy to scan.` };
}
