# What to do next: the website

This folder is the **website**, winkleqr.com. Your three projects are:

| Folder | What it is | GitHub repo |
|---|---|---|
| `winkleqr-site` | Website | `winkleqr-privacy` |
| `QR_Code_Scanner` | Android app | `OfflineQR` |
| `WinkleQR-iOS` | iPhone and iPad app | `WinkleQR-iOS` |

Each one has its own `docs/NEXT-STEPS.md`.

## Look at the new version on your computer
1. Open Terminal and type `cd ~/winkleqr-site`
2. Type `git switch studio-upgrade`
3. Type `npm start`
4. Open http://localhost:8080 in Chrome

## What is new on the `studio-upgrade` branch
- **14 kinds of code** (there were 4): WhatsApp, Instagram, Facebook, email, SMS, phone, location, event, review and
  **links page** are new.
- **Links page**: a free page with a title, a note, a colour and up to 8 links (Instagram, YouTube, WhatsApp and 19 more),
  like the "List of links" on qr-code.io. Everything is packed into the code itself after the `#` of
  `winkleqr.com/l/#...`, so nothing is stored, it never expires and nobody is tracked. It can't be changed after printing
  and can't hold a photo. The page is `l/index.html`.
- **9 ready-made styles**, the same ones as in your apps.
- **Your own logo** in the middle, or one of 16 icons.
- **"Scan me" frames**, colour blends, more dot and corner shapes. You pick from pictures, not menus.
- **"When scanned"** line: says what a phone will do with the code.
- **Copy** button, a bigger Download button, and only one row of posters until you ask for more.
- **A bug fixed**: a Wi-Fi name or password with a `\` in it, or a contact with a `;` in it, gave a wrong code. This bug is on the
  live website until you publish.

## Check before you publish
- [ ] Make a Wi-Fi code and join with a real iPhone and a real Android phone.
- [ ] Scan a WhatsApp code and an event code with both phones.
- [ ] Add your own logo and scan the code.
- [ ] Download a poster PDF and look at it.
- [ ] Open the page on your phone and see if you like it.
- [ ] Make a links page, then **after publishing** scan it with an iPhone and an Android phone and tap every link. (Before
  publishing, the code points at winkleqr.com/l/, which doesn't exist on the live site yet. Use "Open the page" to see it.)

## Publish it
Pushing to `main` puts the website live in a few minutes:

```sh
git switch main
git merge studio-upgrade
git push
```

To go back: `git revert -m 1 HEAD` then `git push` (or ask Claude to undo it).

## Ideas for later
- Own pages for "WhatsApp QR code generator" and "Instagram QR code generator", like the Wi-Fi page, to be found on Google.
- Add the App Store and Google Play links when the apps are out.
- Not planned: codes you can edit after printing, scan counting, and PDF or video codes. They need a server, and would break
  the promise that nothing is uploaded.
