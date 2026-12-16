// Fills the generated slots in every page, so each page stays a plain static file without duplicated sources:
// - <!-- tool:begin --> ... <!-- tool:end -->: copied from partials/tool.html (any partial works the same way).
// - <!-- faq-schema:begin --> ... <!-- faq-schema:end -->: FAQPage structured data built from the page's own
//   visible <section class="faq"> questions, so search engines read exactly what visitors see.
// - Cache busting: every CSS/JS link in the pages and every relative `import` in assets/js carries `?v=<hash of all
//   CSS and JS>`, so after a deploy no browser mixes a fresh file with a stale cached one (GitHub Pages caches 10 min).
// Run after editing a partial, an FAQ, a stylesheet or a script: `npm run build`. The tests fail if anything is out
// of date.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconSvg } from '../assets/js/lib/icons.js';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SLOT = /( *)<!-- ([\w-]+):begin(.*?)-->\n(?:[\s\S]*?\n)? *<!-- \2:end -->/g;

export function htmlPages(dir = root) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name.startsWith('.') || name === 'node_modules' || name === 'partials') return [];
    if (statSync(path).isDirectory()) return htmlPages(path);
    return name.endsWith('.html') ? [path] : [];
  });
}

const ASSET_LINK = /((?:href|src)="(?:\.\.\/)?assets\/[\w/.-]+\.(?:css|js))(?:\?v=\w+)?"/g;
const IMPORT = /((?:from|import)\s*\(?\s*['"]\.{1,2}\/[\w/.-]+\.js)(?:\?v=\w+)?(['"])/g;
const unversioned = (text) => text.replace(/\?v=\w+(?=['"])/g, '');

function assetFiles(dir = join(root, 'assets')) {
  return readdirSync(dir).sort().flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return assetFiles(path);
    return /\.(css|js)$/.test(name) ? [path] : [];
  });
}

/** Short hash of every stylesheet and script, ignoring the version tags themselves. */
export function assetVersion() {
  const hash = createHash('sha256');
  for (const file of assetFiles()) hash.update(relative(root, file)).update(unversioned(readFileSync(file, 'utf8')));
  return hash.digest('hex').slice(0, 10);
}

/** A script with every relative import tagged with the current asset version. */
export function versionImports(js, version = assetVersion()) {
  return js.replace(IMPORT, `$1?v=${version}$2`);
}

export const scriptFiles = () => assetFiles().filter((f) => f.endsWith('.js'));

/** The page with every slot refilled (indented to match the slot) and every asset link version-tagged. */
export function render(html, version = assetVersion()) {
  return fillSlots(html).replace(ASSET_LINK, `$1?v=${version}"`);
}

function fillSlots(html) {
  return html.replace(SLOT, (_, indent, name, note) => {
    const content = name === 'faq-schema' ? faqSchema(html) : withIcons(readFileSync(join(root, 'partials', `${name}.html`), 'utf8'));
    const body = content.trimEnd().split('\n').map((line) => (line ? indent + line : line)).join('\n');
    return `${indent}<!-- ${name}:begin${note}-->\n${body}\n${indent}<!-- ${name}:end -->`;
  });
}

/** {{icon:name}} in a partial becomes that icon's inline SVG (assets/js/lib/icons.js). */
const withIcons = (html) => html.replace(/\{\{icon:(\w+)\}\}/g, (_, name) => iconSvg(name));

const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').trim();

function faqSchema(html) {
  const section = html.match(/<section class="faq"[\s\S]*?<\/section>/)?.[0] ?? '';
  const questions = [...section.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(([, q, a]) => ({
    '@type': 'Question',
    name: plain(q),
    acceptedAnswer: { '@type': 'Answer', text: plain(a) },
  }));
  const data = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: questions };
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = assetVersion();
  for (const file of [...scriptFiles(), ...htmlPages()]) {
    const text = readFileSync(file, 'utf8');
    const output = file.endsWith('.js') ? versionImports(text, version) : render(text, version);
    if (output !== text) {
      writeFileSync(file, output);
      console.log(`updated ${relative(root, file)}`);
    }
  }
}
