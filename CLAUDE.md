# One List

- A rule change is done only when its scenario in `features/` passes. Write the scenario first. `npm test` runs everything.
- `docs/` is public (GitHub Pages). Never put list content or an unlocked key there.
- Syncing works the same way as in the sibling project `shopping-list` (a queue of changes on top of `list.json`). Keep it that way.
- `shopping-list` is served from the same web address, so storage keys start with `onelist.` and the cache is `onelist-shell-v1`.
- A new file in `docs/` that the page needs must be added to `SHELL` in `docs/sw.js`, or the app breaks offline.
- Days are `YYYY-MM-DD` in local time. Never use `toISOString()` for them.
