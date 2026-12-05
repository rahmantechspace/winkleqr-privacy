// Fills the generated slots in every page, so each page stays a plain static file without duplicated sources:
// - <!-- tool:begin --> ... <!-- tool:end -->: copied from partials/tool.html (any partial works the same way).
// - <!-- faq-schema:begin --> ... <!-- faq-schema:end -->: FAQPage structured data built from the page's own
//   visible <section class="faq"> questions, so search engines read exactly what visitors see.
// Run after editing a partial or an FAQ: `npm run build`. tests/pages.test.js fails if a page is out of date.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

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

/** The page with every slot refilled, indented to match the slot. */
export function render(html) {
  return html.replace(SLOT, (_, indent, name, note) => {
    const content = name === 'faq-schema' ? faqSchema(html) : readFileSync(join(root, 'partials', `${name}.html`), 'utf8');
    const body = content.trimEnd().split('\n').map((line) => (line ? indent + line : line)).join('\n');
    return `${indent}<!-- ${name}:begin${note}-->\n${body}\n${indent}<!-- ${name}:end -->`;
  });
}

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
  for (const page of htmlPages()) {
    const html = readFileSync(page, 'utf8');
    const output = render(html);
    if (output !== html) {
      writeFileSync(page, output);
      console.log(`updated ${relative(root, page)}`);
    }
  }
}
