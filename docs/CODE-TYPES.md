# Code types: the shared contract

The website, the Android app and the iPhone app must turn the same form into **the same text, byte for byte**.
This file is copied into all three repos (`docs/CODE-TYPES.md`). Change the format in one, change all three.

| Type | Fields (required in bold) | Text in the code |
|---|---|---|
| Link | **address** | trimmed, `https://` added when there is no scheme |
| Text | **text** | exactly as typed |
| Wi-Fi | **name**, password, security, hidden | `WIFI:T:WPA;S:..;P:..;;` |
| Contact | any of name, phone, email | vCard 3.0, CRLF |
| WhatsApp | **number**, message | `https://wa.me/<digits only>` then `?text=<encoded>` |
| Instagram | **name or link** | `https://www.instagram.com/<name>` |
| Facebook | **page or link** | `https://www.facebook.com/<page>` |
| Email | **address**, subject, message | `mailto:<address>?subject=..&body=..` |
| SMS | **number**, message | `SMSTO:<number>:<message>` |
| Phone | **number** | `tel:<number>` |
| Location | **place, address or "lat, lng"** | `https://www.google.com/maps/search/?api=1&query=<encoded>` |
| Event | **title**, **start**, end, place | iCalendar, CRLF, local time |
| Review | **link** | same as Link |
| Links page | **title**, note, colour, **1–8 links** | `https://winkleqr.com/l/#1~title~note~colour~site~value~caption~…` (see below) |

A missing required field gives an empty string, which means "nothing to encode yet".

## Rules
- **Encoded** means JavaScript's `encodeURIComponent`: UTF-8 percent-encoding that leaves `A-Z a-z 0-9 - _ . ! ~ * ' ( )`
  alone. A space is `%20`, never `+`.
- **Number** (phone, SMS): trim; keep digits, `*` and `#`; keep a leading `+`; a leading `00` becomes `+`. `+` alone is empty.
  WhatsApp then drops everything but the digits.
- **Messages and subjects** are trimmed, and left out when blank. Line breaks in an email message become CRLF (`%0D%0A`).
  SMS always keeps the second colon.
- **Email address**: trimmed and encoded, with `@` and `+` left readable.
- **Instagram and Facebook**: if the value has a scheme, or contains `instagram.com/` / `facebook.com/` (any case), treat it
  as a Link. Otherwise drop one leading `@` and all spaces, and encode the rest.
- **Location**: a value with a scheme is kept as it is.
- **Event**: lines are `BEGIN:VCALENDAR`, `VERSION:2.0`, `BEGIN:VEVENT`, `SUMMARY:`, `LOCATION:` (only if given), `DTSTART:`,
  `DTEND:`, `END:VEVENT`, `END:VCALENDAR`. Times are `yyyyMMddTHHmm00` with no zone. No end, or an end not after the start,
  means one hour. Text is escaped as in the contact card.

## Links page
A page with a title, a short note, a colour and up to 8 links, packed **after the `#`** of one address. Browsers never send
that part to the website, so nothing is stored anywhere. `winkleqr.com/l/` (website repo: `l/index.html`,
`assets/js/links-page.js`) reads it on the phone and draws the page. The apps only make the code.

- **Fields**, in order, joined with `~`: `1` (format version), title, note, colour, then for each link: site, value, caption.
  Every link always has all three fields, so an empty caption leaves `~~`.
- **Each field** is `encodeURIComponent`, then: `%20` becomes `+`, `~` becomes `%7E`, and `%40 %3A %2F %2C` go back to
  `@ : / ,`. A `+` typed by the user is therefore `%2B`.
- **Title and captions**: trimmed, every run of whitespace becomes one space. **Note**: trimmed, CRLF or CR become LF.
  No title, or no link with a value, gives an empty string. Only the first 8 links with a value are kept.
- **Colour**: the digit of a ready-made colour (0 Blue `#527ac9`, 1 Ink `#1f2328`, 2 Rose `#c2416b`, 3 Green `#2f8f5b`,
  4 Violet `#7a5af8`, 5 Sunset `#d9622b`), or any other colour as six lowercase hex digits without `#`.
- **Site keys** and what a bare username turns into (`{u}`). Unknown keys are written as `web`.

| Key | Name | Username link | Hosts a pasted link may use |
|---|---|---|---|
| `web` | Website | none: always a link | any |
| `ig` | Instagram | `https://www.instagram.com/{u}` | instagram.com |
| `yt` | YouTube | `https://www.youtube.com/@{u}` | youtube.com, youtu.be |
| `fb` | Facebook | `https://www.facebook.com/{u}` | facebook.com, fb.com, fb.me |
| `wa` | WhatsApp | number: `https://wa.me/{digits}` | |
| `x` | X | `https://x.com/{u}` | x.com, twitter.com |
| `li` | LinkedIn | `https://www.linkedin.com/in/{u}` | linkedin.com |
| `tt` | TikTok | `https://www.tiktok.com/@{u}` | tiktok.com |
| `th` | Threads | `https://www.threads.com/@{u}` | threads.com, threads.net |
| `sc` | Snapchat | `https://www.snapchat.com/add/{u}` | snapchat.com |
| `tg` | Telegram | `https://t.me/{u}` | t.me, telegram.me |
| `gh` | GitHub | `https://github.com/{u}` | github.com |
| `pi` | Pinterest | `https://www.pinterest.com/{u}` | pinterest.com, pin.it |
| `rd` | Reddit | `https://www.reddit.com/user/{u}` | reddit.com |
| `tw` | Twitch | `https://www.twitch.tv/{u}` | twitch.tv |
| `dc` | Discord | none: always a link | discord.gg, discord.com |
| `sp` | Spotify | none: always a link | spotify.com, spotify.link |
| `be` | Behance | `https://www.behance.net/{u}` | behance.net |
| `dr` | Dribbble | `https://dribbble.com/{u}` | dribbble.com |
| `md` | Medium | `https://medium.com/@{u}` | medium.com |
| `em` | Email | `mailto:{address}` | |
| `ph` | Phone | `tel:{number}` | |

- **Value** (trimmed first; empty means the link is left out):
  - `wa`: the Number rule, then digits only. `ph`: the Number rule. `em`: all whitespace removed.
  - A site with a username link, when the value has no scheme and no `/`: drop one leading `@` and all whitespace.
  - Anything else (a `web`, `dc` or `sp` value, or a pasted link): the Link rule, then one leading `https://` removed
    (any case). `http://` stays.
- The page opens only `https:`, `http:`, `mailto:` and `tel:` addresses. A pasted link whose host is not one of the site's
  hosts shows as a plain website with its real address. The page and the apps show the site's colour with a simple mark,
  not the company's logo.

## Examples every implementation must test
| Input | Output |
|---|---|
| Wi-Fi `Home`, password `a\b;c` | `WIFI:T:WPA;S:Home;P:a\\b\;c;;` |
| Phone `+44 (20) 7946-0000` | `tel:+442079460000` |
| Phone `0091 98765 43210` | `tel:+919876543210` |
| SMS `+91 98765 43210`, ` Hi: there ` | `SMSTO:+919876543210:Hi: there` |
| WhatsApp `+91 98765 43210`, `Hi & bye` | `https://wa.me/919876543210?text=Hi%20%26%20bye` |
| Email `ada@example.com`, `Tea & cake?`, `Hi⏎Ada` | `mailto:ada@example.com?subject=Tea%20%26%20cake%3F&body=Hi%0D%0AAda` |
| Email ` ada+qr@example.com ` | `mailto:ada+qr@example.com` |
| Instagram ` @winkle qr ` | `https://www.instagram.com/winkleqr` |
| Instagram `instagram.com/winkleqr` | `https://instagram.com/winkleqr` |
| Location `Gateway of India, Mumbai` | `https://www.google.com/maps/search/?api=1&query=Gateway%20of%20India%2C%20Mumbai` |
| Event `Tea; cake`, `Hall 1, Pune`, 2027-02-28 23:30 | `SUMMARY:Tea\; cake`, `LOCATION:Hall 1\, Pune`, `DTSTART:20270228T233000`, `DTEND:20270301T003000` |
| Links page ` Rahman `, `My Socials`, colour 0; YouTube `@rahman` `subscribe`; GitHub `github.com/rahman` `give us stars`; Instagram `rahman` `Reels & more ~ daily` | `https://winkleqr.com/l/#1~Rahman~My+Socials~0~yt~rahman~subscribe~gh~github.com/rahman~give+us+stars~ig~rahman~Reels+%26+more+%7E+daily` |
| Links page `Café  Uno`, `Line one⏎Line two`, colour `#0F766E`; WhatsApp `+91 98765 43210`; Phone `0091 98765 43210` `Call us`; Email ` hi@cafe.in `; Instagram `   ` `skipped`; unknown site `cafe.in/menu` `Menu` | `https://winkleqr.com/l/#1~Caf%C3%A9+Uno~Line+one%0ALine+two~0f766e~wa~919876543210~~ph~%2B919876543210~Call+us~em~hi@cafe.in~~web~cafe.in/menu~Menu` |
| Links page value Instagram ` @winkle qr ` / `https://www.instagram.com/winkleqr/`; Website `http://old.example` | `winkleqr` / `www.instagram.com/winkleqr/`; `http://old.example` |

## Wording and privacy
- Type names, in this order: Link, Text, Wi-Fi, Contact, WhatsApp, Instagram, Facebook, Email, SMS, Phone, Location, Event, Review, Links page.
- Type buttons use generic icons (a chat bubble, a camera, people), never the brands' logos. The links page uses each
  site's colour with a simple white mark (drawn in `assets/js/lib/links/sites.js` on the website), still not their logos.
- The app only writes text into the code. It never opens these links or contacts anyone, so no permission is needed.
