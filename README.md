# Krillionaire

<p align="center">
  <img src="assets/logo.png" alt="Krillionaire logo" width="180">
</p>

A Firefox extension that auto-plays [Krillion](https://krillion.io/) using an AI
answerer. Plays both **Daily Dive** and **Puffer Party**.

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

### Daily Dive

1. Go to `https://krillion.io/`.
2. Click **descent** to start.
3. The extension reads each `.prompt`, asks the model for a rare-but-valid answer,
   fills the input, and clicks **DIVE**.

### Puffer Party

1. Join a party room at `https://krillion.io/party/…`.
2. On your turn the extension answers automatically, avoiding words your friends
   have already said this round.

Results are logged to the console (`[Krillionaire] result: …`) and shown in a
small gold badge (bottom-right).

## Notes

- Rarity is graded server-side after submit; the model just guesses an obscure answer.
- MV2 is used for reliability with `about:debugging`; migrate to MV3 if publishing to AMO.
