# One List

A to-do list for the phone, in Swedish, for catching actions in meetings before they are forgotten. Work first, private too.

- `docs/` is the web page, served by GitHub Pages. No build step, no libraries.
- The list itself lives in a separate **private** repo, as `list.json`. Every save is a commit, so old versions can be found there.
- `docs/login.json` holds a GitHub key that only works for that private repo, locked with a password.

Never put the list in this repo: everything on GitHub Pages is public.

## Set up once

1. Create a private repo for the list, for example `one-list-data`.
2. On GitHub: Settings → Developer settings → Fine-grained tokens → Generate new token.
   Choose *Only select repositories* → the private repo, and the permission *Contents: Read and write*.
   Pick a long expiration.
3. Run `npm run setup -- <owner>/one-list-data`, paste the key and choose a password.
4. Commit and push `docs/login.json`.
5. In this repo: Settings → Pages → Deploy from a branch → `main`, folder `/docs`.

When the key expires the page says so. Repeat steps 2–4 with the same password; the devices pick up the new key by themselves.

The page and the locked key are public. Someone who guesses the password can read and change the list, but nothing else
on the GitHub account. That is why the password has to be at least 14 characters.

## On the phone

- **Android:** open the page in Chrome → the three dots in the app → *Installera*. Long-press the icon for *Ny action*.
  *One List* also shows up when sharing text from other apps.
- **iPhone:** open the page in Safari → Share → *Lägg till på hemskärmen*. Open the app from the icon and log in there.

The app cannot ring when it is closed. *Lägg i kalendern* on an action makes a calendar entry that can.

## Develop

`npm run dev` serves the page on http://localhost:8788 with a pretend GitHub in memory (password: `test`).
Add `?sw` to the address to try offline use. `npm test` runs the tests.

The rules are written as scenarios in `features/` and implemented in `docs/core.js` (what is shown when) and
`docs/store.js` (saving and syncing). The screens are in `docs/app.js`. The icon is drawn in `scripts/icon.svg`.
The font is Familjen Grotesk, see `docs/font-license.txt`.
