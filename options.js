"use strict";

const $ = (id) => document.getElementById(id);

async function load() {
  const s = await browser.storage.local.get({
    apiKey: "",
    model: "deepseek/deepseek-v4.1-flash-1017",
    autoPlay: true,
  });
  $("apiKey").value = s.apiKey || "";
  $("model").value = s.model || "";
  $("autoPlay").checked = s.autoPlay !== false;
}

async function save() {
  await browser.storage.local.set({
    apiKey: $("apiKey").value.trim(),
    model: $("model").value.trim() || "deepseek/deepseek-v4.1-flash-1017",
    autoPlay: $("autoPlay").checked,
  });
}

function setStatus(msg, isErr) {
  $("status").textContent = msg;
  $("status").className = isErr ? "err" : "";
}

$("save").addEventListener("click", async () => {
  try {
    await save();
    setStatus("Saved.");
  } catch (e) {
    setStatus("Save failed: " + e.message, true);
  }
});

$("test").addEventListener("click", async () => {
  try {
    await save();
    setStatus("Testing…");
    const resp = await browser.runtime.sendMessage({ type: "test" });
    if (resp && resp.ok) {
      setStatus("OK — model replied: " + JSON.stringify(resp.answer));
    } else {
      setStatus("Test failed: " + (resp && resp.error ? resp.error : "no response"), true);
    }
  } catch (e) {
    setStatus("Test failed: " + e.message, true);
  }
});

load();
