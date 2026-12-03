# Krillionaire

Firefox extension that auto-plays [Krillion](https://krillion.io/) using an AI answerer.
Daily Dive is implemented; Puffer Party is planned.

## Load (local testing)

1. Open `about:debugging` → **This Firefox** → **Load Temporary Add-on…**
2. Select `manifest.json` in this folder.

Temporary add-ons unload when Firefox restarts. Re-load after a restart.

## Configure

1. Open the options page: `about:addons` → **Krillionaire** → **Preferences**, or
   the extension's options link. (Also reachable from the extension's menu.)
2. Paste your **OpenRouter API key** and click **Save & test** to verify.
3. Leave **Auto-play** checked.

The key is stored in `browser.storage.local` only — it never leaves your machine
except in the OpenRouter request itself.

## Use

1. Go to `https://krillion.io/`.
2. Click **descent** to start the daily dive.
3. The extension reads each `.prompt`, asks the model for a rare-but-valid answer,
   fills the input, and clicks **DIVE**. Results are logged to the console
   (`[Krillionaire] result: …`) and shown in a small badge (bottom-right).

## Files

- `manifest.json` — MV2 manifest (persistent background, simplest for local testing).
- `background.js` — holds the OpenRouter call; message handlers `getAnswer` and `test`.
- `content.js` — DOM driver for Daily Dive (prompt → answer → submit → read result).
- `options.html` / `options.js` — API key, model, auto-play toggle.
- `goal.md` — project goal.
- `findings.md` — reverse-engineered site internals.

## Notes

- Rarity is graded server-side after submit; the model just guesses an obscure answer.
- MV2 is used for reliability with `about:debugging`; migrate to MV3 if publishing to AMO.
