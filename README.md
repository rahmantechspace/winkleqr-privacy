# winkleqr.com

The website for [Winkle QR](https://winkleqr.com): the landing page, the privacy policy, and a free QR code
maker and scanner that runs entirely in the browser. Served by GitHub Pages from `main`.

## Why it costs nothing to run

There is no backend. GitHub Pages serves static files; the visitor's own browser encodes, renders and decodes
every code. Each page sets a Content-Security-Policy with `connect-src 'none'`, so after loading it *cannot*
make a network request. That is both the privacy promise and the reason there is no server bill.

## Stack

Plain HTML, modern CSS and native ES modules. No framework, no bundler, no dependencies, no build step:
what is in the repo is exactly what is served, and pages load with zero framework JavaScript.

- **QR encoding** is our own implementation of ISO/IEC 18004 (`assets/js/lib/qr/encoder.js`), cross-checked
  against ZXing.
- **QR reading** uses the browser's built-in `BarcodeDetector` (Chrome, Edge, Samsung Internet). Where it is
  missing, the Scan tab says so; Create works in every modern browser.
- **Payload formats** (Wi-Fi, vCard, links) are ports of the Android app's `PayloadEncoder.kt` and
  `PayloadParser.kt`, so web and app produce identical codes. Keep them in step.

## Layout

```
index.html              landing page
privacy/index.html      privacy policy (keep in step with PRIVACY.md in the app repo)
app/index.html          the web app: Create and Scan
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
  app/                  web app UI: main (tabs), create, scan, result
  lib/                  no UI: qr/ (encoder, render, detect), payload/ (encode, parse), color, dom
img/                    screenshots, posters, device shots
tests/                  unit tests + ZXing cross-check
```

Rules of thumb: `lib/` never touches page structure, so it is unit tested in Node; scanned or typed text is only
ever inserted with `textContent`; no inline `<script>` or `style=""` (the CSP forbids them).

## Develop

```sh
npm start                 # serves on http://localhost:8080 (ES modules need http, not file://)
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

DNS is on Cloudflare with the proxy on and SSL/TLS in Full mode. Daily visits, page views and countries are in the
Cloudflare dashboard under **Analytics → Traffic**, counted from Cloudflare's own request logs: no script or cookie is
added to the pages. Keep **Email Address Obfuscation**, Rocket Loader and Web Analytics' automatic setup **off**:
each injects a script into the pages, which would break the no-third-party-code promise.
