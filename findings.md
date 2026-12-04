# Krillion — reverse-engineered internals

Reverse-engineered by walking through the live site. Used to build the extension's
content script. The extension drives the DOM; it does NOT call the API directly.

## Daily Dive (`/`, no route change)

### Entry
- Home page has a **"descent"** button that starts the dive. No route change (SPA).

### Prompt / question
- `<div class="prompt">…</div>` holds the question text.
  Example: `Name a TV show that first aired between 2000 and 2009 (1,000+ IMDb votes)`

### Answer form
- `<form class="ds-dock">` wraps the timer + input + submit button.
- Timer: `<div class="ds-time-digits">13</div>` — seconds remaining.
  Progress bar: `<div class="ds-fuse-fill" style="transform: scaleX(0.49684)">`
  (scaleX ~0.5 at 13s remaining → total turn time is roughly ~25s; TIGHT.)
- Input: `<input class="ds-input" placeholder="type one answer…" maxlength="256"
  enterkeyhint="send" aria-label="Your answer">` (React-controlled).
- Submit: `<button type="submit" class="ds-dive-btn" disabled>DIVE</button>`
  — disabled while input is empty; must enable before clicking.

### Result / scoring (after submit)
- Result overlay: `<div class="ds-landed" style="--tc: var(--tier-plankton)">`
  - `.tname` = tier name (e.g. "PLANKTON")
  - `.tans` = the answer (e.g. "Camel")
  - `.tpts` = score line (e.g. "+10 PTS · sink 100m")
  - `.tsub` = tier blurb (e.g. "The answer everyone blurts out.")
- Tier "plankton" = most common, +10 PTS. Rarer tiers score higher.
- 7 prompts per day (promptId p1..p7 ↔ round r1..r7).

### API (reference only — the page calls it, we don't)
- `POST /api/submit`
  body: `{ "date": "2026-12-03", "promptId": "p3", "answer": "camel",
    "previewCorrection": true, "playerId": "<uuid>", "runId": "<uuid>" }`
- response: `{ "accepted": true, "answer": "Dromedary", "displayAnswer": "Camel",
    "tier": "plankton", "score": 10, "receipt": "<jwt>" }`
- Rarity is graded server-side AFTER submit (no pre-query). `accepted:false` = invalid.
- `receipt` is a server-signed JWT (anti-cheat) — never forged, just let the site sign it.

## Puffer Party (`/party/ROOM`)

### Structure
- Root: `<div class="ds-root pf-root" data-phase="answering" data-mode="round" data-world="puffer">`.
- Prompt card: `.ds-card .prompt` (e.g. "Name a carnivorous mammal"), plus `.rnd` (round label).
- During a category transition the `.prompt` briefly reads **"New category"** — must skip.
- Answer form (not a `<form>`): `.ds-dock` with `.ds-input` (maxlength 60, "your puffer — type!")
  and `.ds-dive-btn` (`type="button"`, text "SEND"), disabled while empty.
- Status line: `.pf-status` — "▸ your puffer · type an answer" when it is your turn.
- `.ds-time-digits` shows **lives** (heart icon + number), NOT seconds. Turn timer is `.ds-fuse-fill` scaleX.

### Players / used words
- Each player is a `.pf-seat` (`.pf-seat.me` = you). Player name in `.pf-name`.
- A player's latest answer is a `.pf-seat .pf-say` bubble (e.g. mukesh → "lion").
  Only the LATEST word is shown, so the extension must accumulate history itself.
- Health: `.pf-hearts` with `--hearts: N` (lives); `.pf-meter i` width% (air/time meter).

### Turn / outcome
- Your turn = `.ds-input` present + enabled + empty, and `data-phase="answering"`.
- Success (accepted) = your `.pf-say` bubble fills, or `data-phase` leaves "answering".
- Rejection messages:
  - repeated word → `"<word>": already said`
  - invalid word → `"<word>": no echo. try again` (same as Daily Dive)

### Rules
- The puffer can return to you with the SAME prompt or a new one; within a prompt you must
  never repeat any word (your own or others'). Track used words per prompt.

## AI model
- Default model: **`deepseek/deepseek-v4.1-flash-1017`** (configurable in options).
- Runs from the **background script** (`background.js` → `askModel`), which owns the host
  permission `https://openrouter.ai/*`. The content script only sends `{type:"getAnswer"}`.
- Endpoint: `POST https://openrouter.ai/api/v1/chat/completions`.
  - Headers: `Authorization: Bearer <key>`, `HTTP-Referer: https://krillion.io`, `X-Title: Krillionaire`.
  - Body: `{ model, messages, temperature (daily 1.0 / party 0.6), max_tokens: 40, reasoning: { enabled: false } }`.
  - `reasoning.enabled:false` disables DeepSeek V4.1 Flash's thinking mode for speed.
- API key read from `browser.storage.local` (`apiKey`); never exposed to the page.
- Answer parsing: `message.content` → `message.reasoning_content` → `message.reasoning` (fallback
  chain, since DeepSeek sometimes returns the answer only in `reasoning_content`), then stripped
  of quotes/trailing punctuation.
