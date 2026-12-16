// Ready-made styles and the rules that keep a styled code scannable. Ports of the apps' QrTemplates and QrStyleRules:
// keep them in step.

const style = (name, values) => Object.freeze({
  name,
  style: Object.freeze({
    shape: 'square', eyeFrame: 'square', eyeBall: 'square', fill: 'solid', dark: '#000000', dark2: '#000000', eyeColour: null,
    light: '#ffffff', frame: 'none', frameColour: '#00504a', ...values,
  }),
});

/** Styles never carry a logo or a caption: picking one keeps the visitor's own. */
export const READY_STYLES = Object.freeze([
  style('Classic', {}),
  style('Teal', { shape: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded', dark: '#006a62', eyeColour: '#8d4f00' }),
  style('Amber', { shape: 'rounded', eyeFrame: 'rounded', eyeBall: 'circle', dark: '#00504a', frame: 'banner', frameColour: '#8d4f00' }),
  style('Sunset', { shape: 'dots', eyeFrame: 'rounded', eyeBall: 'circle', fill: 'linear', dark: '#c2410c', dark2: '#9d174d', light: '#fff7ed' }),
  style('Ocean', { shape: 'rounded', eyeFrame: 'circle', eyeBall: 'circle', fill: 'radial', dark: '#0369a1', dark2: '#1e3a8a', light: '#f0f9ff', frame: 'bubble', frameColour: '#1e3a8a' }),
  style('Mono', { shape: 'rounded', eyeFrame: 'leaf', eyeBall: 'leaf', dark: '#1f2937', light: '#faf7f2', frame: 'outline', frameColour: '#1f2937' }),
  style('Playful', { shape: 'dots', eyeFrame: 'circle', eyeBall: 'circle', fill: 'linear', dark: '#6d28d9', dark2: '#be185d', light: '#f5f3ff', frame: 'bubble', frameColour: '#6d28d9' }),
  style('Business', { eyeFrame: 'rounded', dark: '#1f2937', frame: 'card', frameColour: '#1f2937' }),
  style('Forest', { shape: 'diamond', eyeFrame: 'leaf', eyeBall: 'circle', fill: 'linear', dark: '#166534', dark2: '#00504a', light: '#f0fdf4' }),
]);

const LEVELS = 'LMQH';

/**
 * The error correction a style needs, never below what was asked for: H when a logo hides modules, Q when the modules
 * are not plain squares (rounder dots leave less ink).
 */
export function errorCorrectionFor(s, asked = 'M') {
  const plain = s.shape === 'square' && s.eyeFrame === 'square' && s.eyeBall === 'square';
  const needed = s.logo ? 'H' : plain ? 'L' : 'Q';
  return LEVELS[Math.max(LEVELS.indexOf(needed), LEVELS.indexOf(asked))];
}

/**
 * Very long text, a logo and separate dots together did not read back in our tests (81 x 81 modules), at any image
 * size. Each pair is fine. Chrome's test read catches it; this rule speaks up in browsers that cannot do one.
 */
export const tooDense = (size, s) => size > 69 && Boolean(s.logo) && (s.shape === 'dots' || s.shape === 'diamond');

/** Every colour the code is drawn in, for contrast checks. */
export const inksOf = (s) => [s.dark, ...(s.fill === 'solid' ? [] : [s.dark2]), ...(s.eyeColour ? [s.eyeColour] : [])];
