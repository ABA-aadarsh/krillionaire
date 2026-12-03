# Krillionaire — Project Goal

## Principal goal

Build a **Firefox extension** that plays Krillion (https://krillion.io/) automatically, using an AI model to generate answers, fast enough to stay within each game's time limit.

The extension must handle **both** game modes on the site:

1. **Daily Dive** (`/`)
2. **Puffer Party** (`/party`)

## The two modes

### Daily Dive — solo, maximize answer rarity

- Solo game, one player.
- The game gives a **prompt/question**; the player answers with a **single word**.
- Scoring rewards **rarity**: the rarer the answer, the better the score. Obvious/common answers barely count.
- The AI must pick a word that is *both* a valid fit for the prompt *and* uncommon, to score high.

### Puffer Party — multiplayer survival, track used words

- Turn-based game with friends. Rounds of prompts, rotating turns.
- Goal: **stay alive until the end**.
- Failing your turn drains a **health bar**.
- A player **cannot reuse an answer already said by a friend** in the game.
- Therefore the extension must **track the words other players have already said** and exclude them when generating answers.

## AI model

- Use an AI model to answer prompts. For testing: **OpenCode DeepSeek v4.1 Flash** (or as configured).
- Speed is a hard requirement: answers must be produced within the game's time limit.

## Ambiguities to resolve (need a browser walkthrough or source inspection)

1. **Rarity signal** — how does Daily Dive score/rank answers, and is there a way for the AI to know how rare a word is before answering? (Is there a public API, or only the game's own scoring?)
2. **Time limits** — exact per-turn timers for each mode.
3. **Answer submission** — the exact input field / submit flow the extension must drive in each mode.
4. **Puffer Party state** — how the game exposes (a) the current prompt, (b) whose turn it is, (c) the list of already-used words, and (d) the health bar. Real-time transport (WebSocket / polling)?
5. **AI invocation** — where the AI call runs from (content script vs. background script) and which API endpoint/model string to call.
6. **Anti-cheat / ToS** — whether automating play violates Krillion's terms; the extension should stay within what the user is comfortable with.

## Out of scope (for now, unless the user says otherwise)

- **Unlimited** mode (`/unlimited/classic`) and **Themed packs** (`/packs`) — present on the site but not listed as targets.
