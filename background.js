"use strict";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash-1017";

// Daily Dive rewards RARITY: obscure-but-valid answers score more.
const DAILY_SYSTEM = [
  "You are playing 'Krillion', a word game. You are given a prompt and must answer with a SINGLE word or short name.",
  "Your answer must be a REAL, specific, verifiable word or name that actually satisfies the prompt's exact constraints (the game rejects unrecognized answers).",
  "It must be as UNCOMMON and obscure as possible, because rarer answers score far more points.",
  "Avoid the most obvious answer that everyone would say.",
  "Reply with ONLY the answer: one word or short name, no explanation, no quotes, no surrounding punctuation.",
].join(" ");

// Puffer Party rewards SURVIVAL + RARITY: the game rejects unrecognized answers
// ("no echo"), so answers must still be recognizable — but rarer answers score
// more points and regain health faster, so avoid only the single most obvious one.
const PARTY_SYSTEM = [
  "You are playing 'Puffer Party', a pass-the-bomb word game where you must answer a prompt to survive.",
  "Your answer must be a REAL, recognizable word or short name that clearly fits the prompt.",
  "The game checks answers against a fixed list and rejects anything it does not recognize, so stay recognizable — but do NOT pick the single most obvious answer everyone gives.",
  "Prefer a somewhat uncommon answer: rarer answers score more points and regain health faster, but it must still be one the game will accept.",
  "Do not repeat any answer that has already been used this round.",
  "Reply with ONLY the answer: one word or short name, no explanation, no quotes, no surrounding punctuation.",
].join(" ");

async function getSettings() {
  return browser.storage.local.get({ apiKey: "", model: DEFAULT_MODEL });
}

function cleanAnswer(raw) {
  return String(raw)
    .trim()
    .replace(/^["'“”‘’]+/, "")
    .replace(/["'“”‘’]+$/, "")
    .replace(/[.\s]+$/, "")
    .trim();
}

async function askModel(prompt, usedWords, mode) {
  const { apiKey, model } = await getSettings();
  if (!apiKey) {
    throw new Error("OpenRouter API key is not set. Open the Krillionaire options page.");
  }

  const system = mode === "party" ? PARTY_SYSTEM : DAILY_SYSTEM;
  const messages = [{ role: "system", content: system }];
  if (usedWords && usedWords.length) {
    messages.push({
      role: "system",
      content: "These answers were already used and are NOT allowed: " + usedWords.join(", "),
    });
  }
  messages.push({ role: "user", content: prompt });

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + apiKey,
      "HTTP-Referer": "https://krillion.io",
      "X-Title": "Krillionaire",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: mode === "party" ? 0.6 : 1.0,
      max_tokens: 40,
      reasoning: { enabled: false }, // DeepSeek V4.1 Flash has a thinking mode; disable it
    }),
  });

  let data = {};
  try {
    data = await res.json();
  } catch (_) {
    /* non-JSON error body */
  }

  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || ("OpenRouter HTTP " + res.status);
    throw new Error(msg);
  }

  // Fallback chain: content → reasoning_content → reasoning. DeepSeek V4.1 Flash
  // sometimes puts the finished answer in reasoning_content with content empty.
  const msg = data.choices && data.choices[0] && data.choices[0].message;
  const content = msg && (msg.content || msg.reasoning_content || msg.reasoning);
  if (!content) throw new Error("Empty model response. Raw message: " + JSON.stringify(msg || data));

  return cleanAnswer(content);
}

// Toolbar icon → open the options page (where the API key lives).
browser.browserAction.onClicked.addListener(() => {
  browser.runtime.openOptionsPage();
});

browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;

  if (msg.type === "getAnswer") {
    askModel(msg.prompt, msg.usedWords || [], msg.mode || "daily")
      .then((answer) => sendResponse({ ok: true, answer }))
      .catch((err) => sendResponse({ ok: false, error: String((err && err.message) || err) }));
    return true; // keep channel open for async sendResponse
  }

  if (msg.type === "test") {
    askModel("Reply with exactly the word: OK", [], "daily")
      .then((answer) => sendResponse({ ok: true, answer }))
      .catch((err) => sendResponse({ ok: false, error: String((err && err.message) || err) }));
    return true;
  }
});
