// Pure payload builder, no chrome.* calls, so node --test covers it.
// The popup is glue; this is the contract with POST /v1/items.
// The one address to change for a copy that lives somewhere else (and host_permissions in manifest.json).
const HELMME = "http://localhost:3001";

// Selection and note ride in `original`: the server files both for search.
function buildItem(tab, selection, note) {
  const url = (tab && tab.url) || "";
  const title = ((tab && tab.title) || "").trim().slice(0, 500) || url;
  const original = { captured_from: "extension" };
  const sel = (selection || "").trim().slice(0, 5000);
  if (sel) original.selected_text = sel;
  const jot = (note || "").trim().slice(0, 5000);
  if (jot) original.note_text = jot;
  return { source_type: "url", raw_ref: url, title, original };
}

function isSavableUrl(url) {
  return /^https?:\/\//i.test(url || "");
}

// Saves go through the app, not straight to the API, so they land in the account
// that is signed in there. Without an account they land with the saves on this computer.
async function sendItem(item) {
  const r = await fetch(`${HELMME}/api/v1/items`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  if (r.status === 401) throw new Error("signin");
  if (!r.ok) throw new Error(`refused ${r.status}`);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { buildItem, isSavableUrl };
}
