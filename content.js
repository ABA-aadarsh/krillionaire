"use strict";

(function () {
  const PROMPT_SEL = ".prompt";
  const INPUT_SEL = ".ds-input";
  const BUTTON_SEL = ".ds-dive-btn";
  const MAX_ATTEMPTS = 5;

  let lastPrompt = "";        // Daily Dive dedup
  let answeredThisTurn = false; // Puffer Party dedup
  let busy = false;
  let settings = { autoPlay: true };

  const log = (msg) => console.log("[Krillionaire]", msg);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const normalize = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();

  browser.storage.local.get({ autoPlay: true }).then((s) => {
    settings = s;
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.autoPlay) {
      settings.autoPlay = changes.autoPlay.newValue;
    }
  });

  function isParty() {
    return !!document.querySelector(".pf-root") || location.pathname.startsWith("/party");
  }

  function readPrompt() {
    const el = document.querySelector(PROMPT_SEL);
    return el ? el.textContent.trim() : "";
  }

  // Real prompt, or "" during transitions like "New category".
  function realPrompt() {
    const p = readPrompt();
    if (!p) return "";
    const n = normalize(p);
    if (/new category/i.test(n)) return "";
    if (/^(category|get ready|waiting|\.{2,})$/.test(n)) return "";
    return p;
  }

  // Daily Dive: seconds remaining. Party: the .ds-time-digits shows lives, not seconds.
  function remainingSeconds() {
    const el = document.querySelector(".ds-time-digits");
    if (!el) return Infinity;
    const n = parseInt(el.textContent, 10);
    return Number.isFinite(n) ? n : Infinity;
  }

  // --- Puffer Party used-word history (accumulated per prompt, by us) ---
  const usedHistory = new Map(); // normalized prompt -> Set(normalized words)
  let activePrompt = "";         // last real prompt, used as the history key

  function addUsedWord(prompt, word) {
    if (!prompt || !word) return;
    const k = normalize(prompt);
    if (!k) return;
    if (!usedHistory.has(k)) usedHistory.set(k, new Set());
    usedHistory.get(k).add(normalize(word));
  }

  function collectUsedWords(prompt) {
    if (!prompt) return [];
    return [...(usedHistory.get(normalize(prompt)) || [])];
  }

  // Accumulate other players' answers as their .pf-say bubbles update. The bubble
  // mirrors live typing (e.g. "c", "co", "coff", "coffee"), so only commit a word
  // once it has been stable. Each word is attributed to the prompt that was active
  // when it FIRST appeared (not when it settled), so a slow settle straddling a
  // category transition can't land the word under the wrong prompt.
  const saySeen = new Map();       // element -> { text, since, prompt }
  const sayCommitted = new Map();  // element -> last text committed to history
  const SETTLE_MS = 800;
  let watchPrompt = "";            // prompt the say-tracking state was built for

  function commitSay(el, text, prompt) {
    if (!text) return;
    if (sayCommitted.get(el) === text) return;
    addUsedWord(prompt, text);
    sayCommitted.set(el, text);
  }

  // At a prompt boundary, commit every still-visible bubble to the OLD prompt.
  // This catches answers that never got a chance to settle before the round moved on.
  function flushSays() {
    document.querySelectorAll(".pf-seat .pf-say").forEach((el) => {
      const t = el.textContent.trim();
      const prev = saySeen.get(el);
      if (t) commitSay(el, t, (prev && prev.prompt) || watchPrompt);
    });
  }

  function watchSays() {
    const now = Date.now();

    // New prompt: flush the old prompt's still-visible answers, then reset state so
    // the same word can be committed again under the new prompt.
    if (activePrompt && activePrompt !== watchPrompt) {
      if (watchPrompt) flushSays();
      watchPrompt = activePrompt;
      saySeen.clear();
      sayCommitted.clear();
    }

    document.querySelectorAll(".pf-seat .pf-say").forEach((el) => {
      const t = el.textContent.trim();
      const prev = saySeen.get(el);

      if (!prev || prev.text !== t) {
        // Bubble cleared before it settled → commit the last non-empty value, so a
        // fast-clearing answer isn't lost. (Non-empty→non-empty is live typing;
        // never commit a fragment.)
        if (prev && prev.text && !t) {
          commitSay(el, prev.text, prev.prompt || watchPrompt);
        }
        saySeen.set(el, { text: t, since: now, prompt: activePrompt || watchPrompt });
        return;
      }

      // Stable text: commit once it has been present long enough.
      if (!t) return;
      if (now - prev.since >= SETTLE_MS) {
        commitSay(el, t, prev.prompt || watchPrompt);
      }
    });
  }

  // The input is always present in party (so you can pre-type an answer); only the
  // SEND action is gated to your turn. ".pf-status" reads "your puffer" only then.
  function isMyTurnParty() {
    const status = document.querySelector(".pf-status");
    return !!(status && /your puffer/i.test(status.textContent));
  }

  // React-controlled inputs ignore plain `.value = x`; use the native setter + input event.
  function setNativeValue(input, value) {
    const proto =
      input instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  async function submit(answer) {
    const input = document.querySelector(INPUT_SEL);
    if (!input) return false;
    setNativeValue(input, answer);
    await wait(60); // let React re-render and enable the SEND/DIVE button

    const btn = document.querySelector(BUTTON_SEL);
    if (btn && !btn.disabled) {
      btn.click();
      return true;
    }
    return false;
  }

  // --- status badge (bottom-right, non-interactive) ---
  function badge() {
    let el = document.getElementById("krill-badge");
    if (el) return el;
    el = document.createElement("div");
    el.id = "krill-badge";
    el.style.cssText =
      "position:fixed;right:12px;bottom:12px;z-index:999999;" +
      "display:flex;align-items:center;gap:8px;" +
      "background:linear-gradient(180deg,rgba(8,28,20,.92),rgba(4,18,13,.92));" +
      "color:#ffe08a;font:12px/1.4 monospace;padding:6px 12px 6px 6px;" +
      "border:1px solid rgba(246,201,68,.35);border-radius:999px;" +
      "max-width:360px;pointer-events:none;box-shadow:0 6px 18px rgba(0,0,0,.4);";

    const img = document.createElement("img");
    img.src = browser.runtime.getURL("assets/icons/coin32.png");
    img.alt = "";
    img.style.cssText = "width:20px;height:20px;flex:0 0 auto;";

    const text = document.createElement("span");
    text.id = "krill-badge-text";
    text.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

    el.appendChild(img);
    el.appendChild(text);
    document.body.appendChild(el);
    return el;
  }
  function showBadge(text) {
    const el = badge();
    el.querySelector("#krill-badge-text").textContent = text;
  }

  function watchResult() {
    const start = Date.now();
    const timer = setInterval(() => {
      const landed = document.querySelector(".ds-landed");
      if (landed) {
        const tier = (landed.querySelector(".tname") || {}).textContent || "";
        const pts = (landed.querySelector(".tpts") || {}).textContent || "";
        const ans = (landed.querySelector(".tans") || {}).textContent || "";
        const line = `${ans.trim()} → ${tier.trim()} ${pts.replace(/\s+/g, " ").trim()}`.trim();
        log("result: " + line);
        showBadge(line);
        clearInterval(timer);
      } else if (Date.now() - start > 8000) {
        clearInterval(timer);
      }
    }, 200);
  }

  async function waitUntil(predicate, timeoutMs) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (predicate()) return true;
      await wait(120);
    }
    return false;
  }

  async function waitForOutcome(timeoutMs) {
    const start = Date.now();
    const party = isParty();
    while (Date.now() - start < timeoutMs) {
      if (/no echo|already said/i.test(document.body.innerText)) return "rejected";
      if (!party && document.querySelector(".ds-landed")) return "accepted";
      if (party) {
        // Accepted: the puffer passed on, so the status line leaves "your puffer".
        // (Do NOT use the .pf-say bubble — it fills with your typed answer immediately.)
        const status = document.querySelector(".pf-status");
        if (status && !/your puffer/i.test(status.textContent)) return "accepted";
      }
      await wait(150);
    }
    return "timeout";
  }

  async function answerCurrent(prompt) {
    const party = isParty();
    // It's our turn, so every other player's bubble now holds their FINAL answer
    // (no one else is typing). Force-commit all visible bubbles immediately — the
    // settle window is too slow when the turn rotates quickly and would miss a word.
    if (party) flushSays();
    const used = party ? collectUsedWords(prompt) : [];
    if (party) log(`party turn: prompt "${prompt}" · used: ${used.join(", ") || "(none)"}`);

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      if (!party && remainingSeconds() < 4) {
        log("out of time — skipping round");
        showBadge("out of time");
        return;
      }
      const resp = await browser.runtime.sendMessage({
        type: "getAnswer",
        prompt,
        usedWords: used,
        mode: party ? "party" : "daily",
      });
      if (!resp || !resp.ok) {
        log("AI error: " + (resp && resp.error ? resp.error : "no response"));
        showBadge("AI error — see console");
        return;
      }
      const answer = resp.answer;
      const key = normalize(answer);
      // Local guard: the model sometimes repeats a word already used this round
      // despite the instruction. Never submit a duplicate.
      if (used.includes(key)) {
        log(`AI repeated a used word "${answer}" — trying another`);
        continue;
      }
      used.push(key);
      log(`attempt ${attempt} (${party ? "party" : "daily"}): prompt "${prompt}" → "${answer}"`);

      const ok = await submit(answer);
      if (!ok) {
        log("submit failed (no input/button found)");
        return;
      }

      const outcome = await waitForOutcome(party ? 5000 : 8000);
      if (outcome === "accepted") {
        if (party) addUsedWord(prompt, answer);
        log(`accepted: "${answer}"`);
        if (!party) watchResult();
        else showBadge(`answered "${answer}" · used: ${collectUsedWords(prompt).length}`);
        return;
      }
      if (outcome === "rejected") {
        log(`rejected: "${answer}" — trying another`);
        // Remember rejected answers ("no echo" = not in the game's answer bank,
        // "already said" = duplicate) so the model never re-suggests them.
        addUsedWord(prompt, answer);
        await waitUntil(() => !/no echo|already said/i.test(document.body.innerText), 4000);
        // A rejection can cost a life and hand the turn to the next puffer.
        // Re-check before burning another attempt on a turn we no longer hold.
        if (party && !isMyTurnParty()) {
          log("turn passed after rejection — stopping this turn");
          return;
        }
        continue;
      }
      log("no clear outcome in time — moving on");
      return;
    }
    log("max attempts reached for this prompt");
  }

  async function tick() {
    if (busy) return;
    if (settings.autoPlay === false) return;

    const party = isParty();
    const prompt = realPrompt();
    if (party && prompt) activePrompt = prompt;
    if (party) watchSays();

    if (!prompt) return;

    const input = document.querySelector(INPUT_SEL);
    if (!input) return;

    if (party) {
      if (!isMyTurnParty()) {
        answeredThisTurn = false;
        return;
      }
      if (answeredThisTurn) return;
      answeredThisTurn = true;
    } else {
      if (input.value.trim() !== "") return;
      if (prompt === lastPrompt) return;
      if (remainingSeconds() < 3) return;
      lastPrompt = prompt;
    }

    busy = true;
    try {
      await answerCurrent(prompt);
    } catch (e) {
      log("error: " + e);
    } finally {
      busy = false;
    }
  }

  new MutationObserver(tick).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  setInterval(tick, 800); // safety net for React in-place updates
})();
