# winkleqr.com

The website for [Winkle QR](https://winkleqr.com): the landing page, the privacy policy, and a free QR code
maker and poster maker that runs entirely in the browser. The site (like the apps) only makes codes: phone
cameras read QR codes natively, so there is no scanner. Served by GitHub Pages from `main`.

**New here? Read [docs/NEXT-STEPS.md](docs/NEXT-STEPS.md) first.** It says what to do, step by step.

## Why it costs nothing to run

There is no backend. GitHub Pages serves static files; the visitor's own browser encodes, renders and decodes
every code. Each page sets a Content-Security-Policy with `connect-src 'none'`, so after loading it *cannot*
make a network request. That is both the privacy promise and the reason there is no server bill.

## Stack

Plain HTML, modern CSS and native ES modules. No framework, no bundler, no dependencies, no build step:
what is in the repo is exactly what is served, and pages load with zero framework JavaScript.

- **QR encoding** is our own implementation of ISO/IEC 18004 (`assets/js/lib/qr/encoder.js`), cross-checked
  against ZXing.
- **Scan check**: before download, codes and posters are read back with the browser's built-in `BarcodeDetector`
  (Chrome, Edge, Samsung Internet) to prove they scan. Where it is missing the check falls back to a contrast check.
- **Posters** (`assets/js/lib/poster/designs.js`): 12 designs x 3 colour themes, each a pure function to SVG with
  every typed value XML-escaped. Downloads are rasterised on a canvas; PDFs come from `assets/js/lib/pdf.js`, a
  tiny one-page JPEG-in-PDF writer. Sizes: A4, US Letter, A5, A6, an 85 x 55 mm card and a 60 x 60 mm
  sticker (the page turns to match the poster), or a PNG for a phone (1080 px wide) or for print (3300 px).
- **One studio** (`partials/studio.html`, `assets/js/app/studio.js`): the same form makes the plain code or, with the
  QR code / Poster switch, the poster. The landing hero and every generator page use this one partial.
- **Payload formats**: 14 code types, described in `docs/CODE-TYPES.md`. The apps follow the same file, so web and app
  produce identical codes. Keep them in step.
- **Code styles** (`lib/qr/render.js`, `frame.js`, `styles.js`): dots, corners, gradients, a logo, a frame with a caption, and
  9 ready-made styles, all ports of the apps' Style Studio. A logo or rounder dots raise the error correction by themselves.
- **Icons** (`lib/icons.js`): one set for the type buttons and the logos. `{{icon:name}}` in a partial becomes inline SVG on
  build. Generic marks only, no brand logos.
- **Links page** (`l/index.html`, `assets/js/links-page.js`, `lib/links/`): the whole page travels after the `#` of
  `winkleqr.com/l/#1~...`, which browsers never send to the server. `sites.js` holds the 22 sites with their colours and
  marks, `page.js` reads the address back and only ever opens http(s), mailto and tel links; a link that isn't on the
  site it claims shows as a plain website with its real address.

## Layout

```
index.html              landing page
app/index.html          the QR code generator and poster studio (targets "free QR code generator")
wifi-qr-code-generator/ the same tool opening on Wi-Fi (<body data-qr-type="wifi">), with its own copy and FAQ
contact-qr-code-generator/  the same, for contact (vCard) codes
l/index.html            the links page a links-page code opens; explains itself when opened without a #
privacy/index.html      privacy policy with Website / Android / iPhone tabs (keep in step with both app repos)
partials/               the tool and footer markup, copied into pages by `npm run build`
robots.txt, sitemap.xml list every page; add new pages to the sitemap (a test checks)
assets/css/
  tokens.css            colours, shadows, sizes; light + dark
  base.css              element defaults
  layout.css            top bar, section strips, footer
  components.css        badge, pill, button, card, tag, stat
  home.css | policy.css | app.css   one file per page
assets/js/
  theme-init.js         sets the theme before first paint (classic script on purpose)
  theme-toggle.js       the light/dark button
  home.js               landing page demo code
  app/                  web app UI: main, studio (mode switch), create (the code), style-panel (its look), poster (poster mode)
  scatter.js            blurred poster designs in the page margins
  policy-tabs.js        Website / Android / iPhone tabs on the privacy page
  lib/                  no UI: qr/ (encoder, render, frame, styles, detect), payload/ (encode), poster/ (designs),
                        raster, icons, pdf, color, xml, dom
img/                    screenshots, posters, device shots
docs/                   NEXT-STEPS (what to do now), CODE-TYPES (the text inside each code, shared with the apps)
tests/                  unit tests + ZXing cross-check
```

Every CSS/JS link and every relative `import` carries `?v=<hash of all CSS and JS>`, written by `npm run build`, so
after a deploy no browser mixes fresh files with stale cached ones. Run the build after any CSS/JS change; a test
fails if you forget.

Rules of thumb: `lib/` never touches page structure, so it is unit tested in Node; typed text is only
ever inserted with `textContent`; no inline `<script>` or `style=""` (the CSP forbids them).

## Develop

Pages are plain static files. Shared markup lives once in `partials/` and is copied into each page's
`<!-- name:begin -->` slot by `npm run build`, which also generates each page's FAQ structured data from its visible
FAQ. Edit the partial or the FAQ, run the build, commit both. `npm test` fails if a page is out of date, and checks
every page's title, description, canonical URL, share image, single h1 and image sizes.

```sh
npm start                 # serves on http://localhost:8080 with caching off (ES modules need http, not file://)
npm run build             # refill partials, FAQ structured data and ?v= asset versions
npm test                  # unit tests, Node 20+
npm run test:zxing        # encodes ~570 codes, has ZXing decode each and compare module-for-module
```

`test:zxing` needs a JDK and ZXing core, for example:

```sh
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
ZXING_JAR=$(find ~/.gradle/caches -name 'core-3.*.jar' -path '*zxing*' | head -1) \
npm run test:zxing
```

## Deploy

Push to `main`. GitHub Pages publishes it to winkleqr.com (custom domain set by `CNAME`, HTTPS enforced,
which the camera requires).

## Traffic numbers

**Bookmark https://winkleqr.com/stats/**: unique visitors per day and views per page, no login. The footer shows the
running total. Both come from `worker/counter.js`, a Cloudflare Worker on the page routes that counts each person once
a day with a salted, one-way fingerprint (no cookie, no stored IP; salts and fingerprints are deleted daily) into the
D1 database `winkleqr-stats` (`worker/schema.sql`). Tests in `tests/counter.test.js` run its real SQL on SQLite.
Free-plan limits cover about 30,000 unique visitors a day; routes fail open, so beyond that only counting pauses.

Cloudflare's own dashboard (Analytics → Traffic) has request-level totals as well:

DNS is on Cloudflare with the proxy on and SSL/TLS in Full mode. Daily visits, page views and countries are in the
Cloudflare dashboard under **Analytics → Traffic**, counted from Cloudflare's own request logs: no script or cookie is
added to the pages. Keep **Email Address Obfuscation**, Rocket Loader and Web Analytics' automatic setup **off**:
each injects a script into the pages, which would break the no-third-party-code promise.
