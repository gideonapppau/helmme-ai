// Popup glue: tab info + selected text in, one POST out. No decisions asked.
const titleEl = document.getElementById("title");
const domainEl = document.getElementById("domain");
const selEl = document.getElementById("sel");
const noteEl = document.getElementById("note");
const saveBtn = document.getElementById("save");
const msgEl = document.getElementById("msg");

let tab = null;
let selection = "";

function say(text, cls) {
  msgEl.textContent = text;
  msgEl.className = "msg" + (cls ? " " + cls : "");
}

async function init() {
  try {
    const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = t || null;
  } catch {
    tab = null;
  }
  if (!tab || !isSavableUrl(tab.url)) {
    titleEl.textContent = "Nothing to save here";
    domainEl.innerHTML = "&nbsp;";
    saveBtn.disabled = true;
    say("Open a web page first.");
    return;
  }
  titleEl.textContent = tab.title || tab.url;
  try {
    domainEl.textContent = new URL(tab.url).hostname;
  } catch {
    domainEl.innerHTML = "&nbsp;";
  }
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => (window.getSelection ? String(window.getSelection()) : ""),
    });
    selection = (res && res.result) || "";
  } catch {
    selection = ""; // restricted pages (chrome://, store) — save without it
  }
  if (selection.trim()) {
    selEl.textContent = selection.trim().slice(0, 160);
    selEl.hidden = false;
  }
}

saveBtn.addEventListener("click", async () => {
  saveBtn.disabled = true;
  say("Saving");
  const how = await save(buildItem(tab, selection, noteEl ? noteEl.value : "")).catch(() => "refused");
  if (how === "saved") { say("Saved.", "ok"); return void sendWaiting(); }
  if (how === "waiting") return say("Saved on this device. It goes to helmme when there\u2019s a connection.", "ok");
  if (how === "signin") {
    const a = document.createElement("a");
    a.href = `${HELMME}/sign-in`;
    a.target = "_blank";
    a.textContent = "Sign in to helmme";
    msgEl.className = "msg err";
    msgEl.replaceChildren(a, " first, then save again.");
  } else say("That didn\u2019t save. Is helmme running?", "err");
  saveBtn.disabled = false;
});

init();
