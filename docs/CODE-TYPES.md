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

## Wording and privacy
- Type names, in this order: Link, Text, Wi-Fi, Contact, WhatsApp, Instagram, Facebook, Email, SMS, Phone, Location, Event, Review.
- Use generic icons (a chat bubble, a camera, people), never the brands' logos.
- The app only writes text into the code. It never opens these links or contacts anyone, so no permission is needed.
