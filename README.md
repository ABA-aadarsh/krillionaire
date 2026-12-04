# Krillionaire 🪙

A Firefox extension that auto-plays [Krillion](https://krillion.io/) using an AI
answerer. Daily Dive is implemented; Puffer Party is planned.

The name is a play on "krill" + "billionaire" — the bot's job is to *get rich*:
it answers each prompt with the rarest valid word it can think of.

## How it works

1. A content script (`content.js`) watches the Krillion page for a prompt.
2. It asks the background script for an answer via `runtime.sendMessage`.
3. The background script (`background.js`) calls **OpenRouter** (DeepSeek V4.1
   Flash by default) with the prompt, using your API key from `storage.local`.
4. The content script fills the input and submits, then reads the result.

The API key never touches the Krillion page — it lives in `storage.local` and
only leaves your machine inside the OpenRouter request.

## Load (local testing)

1. Open `about:debugging` → **This Firefox** → **Load Temporary Add-on…**
2. Select `manifest.json` in this folder.

Temporary add-ons unload when Firefox restarts. Re-load after a restart.

## Configure

1. Open the options page — either click the **Krillionaire toolbar icon**, or go
   to `about:addons` → **Krillionaire** → **Preferences**.
2. Paste your **OpenRouter API key** and click **Save & test** to verify.
3. Leave **Auto-play** checked.

## Use

1. Go to `https://krillion.io/`.
2. Click **descent** to start the daily dive.
3. The extension reads each `.prompt`, asks the model for a rare-but-valid answer,
   fills the input, and clicks **DIVE**. Results are logged to the console
   (`[Krillionaire] result: …`) and shown in a small gold badge (bottom-right).

## Files

- `manifest.json` — MV2 manifest (persistent background, simplest for local testing).
- `background.js` — OpenRouter call (`askModel`); message handlers `getAnswer` / `test`;
  toolbar icon → opens options.
- `content.js` — DOM driver for Daily Dive (prompt → answer → submit → read result).
- `options.html` / `options.js` — API key, model, auto-play toggle (the "richy" themed page).
- `assets/` — branding:
  - `logo.png` — master logo (1254×1254).
  - `coin.png` — coin asset (1266×1242).
  - `icons/` — generated sizes: `icon{16,32,48,96,128,256,512}.png` (manifest icons),
    `coin{32,96}.png` (badge + options decorations).
- `scripts/gen-icons.ps1` — regenerates icon sizes from `logo.png` / `coin.png`.
- `goal.md` — project goal.
- `findings.md` — reverse-engineered site internals.

## Notes

- Rarity is graded server-side after submit; the model just guesses an obscure answer.
- MV2 is used for reliability with `about:debugging`; migrate to MV3 if publishing to AMO.
- Regenerate icon sizes after changing the art with
  `powershell -ExecutionPolicy Bypass -File scripts\gen-icons.ps1`.
