// Saves that couldn't be sent yet wait here, in the browser, and go out by themselves later.
// Each has its own ticket (client_id), so sending one twice still makes one save. It also
// remembers whose it is, so it never lands in the account of the next person to sign in.
const WAITING = "waiting", WHO = "owner", MOST = 500;

const kept = async (key, none) => (await chrome.storage.local.get(key))[key] ?? none;
/** One change to the list at a time, across the popup and the background. */
const alone = (name, run) => navigator.locks.request(name, run);
const change = (how) => alone("helmme-list", async () => { const list = how(await kept(WAITING, [])); await chrome.storage.local.set({ [WAITING]: list }); return list; });

/** Says no: sending this same save again won't help. Everything else is worth another try. */
const refused = (status) => status >= 400 && status < 500 && ![401, 403, 408, 409, 429].includes(status);

async function post(item, owner) {
  let r;
  try {
    r = await fetch(`${HELMME}/api/v1/items`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(owner && { "x-helmme-owner": owner }) },
      body: JSON.stringify(item),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    return { status: 0 };
  }
  if (!r.ok) return { status: r.status };
  // Hotel Wi-Fi answers everything with its own sign-in page. That isn't a save.
  const got = await r.json().catch(() => null);
  if (typeof got?.id !== "string") return { status: 0 };
  const who = r.headers.get("x-helmme-owner");
  if (who) await chrome.storage.local.set({ [WHO]: who });
  return { status: 200, id: got.id };
}

/** "saved", "waiting" (kept on this device), "signin" or "refused". */
async function save(item) {
  const held = { ...item, client_id: crypto.randomUUID(), captured_at: new Date().toISOString() };
  const owner = await kept(WHO, "");
  const list = await change((l) => (l.length < MOST ? [...l, { item: held, owner }] : l));
  const safe = list.some((h) => h.item.client_id === held.client_id);
  const { status } = await alone("helmme-send", () => post(held, ""));
  const drop = () => change((l) => l.filter((h) => h.item.client_id !== held.client_id));
  if (status === 200) { await drop(); return "saved"; }
  if (refused(status)) { await drop(); return "refused"; }
  // Signed out, or nobody has ever saved from this browser: there is no account to keep it for.
  if (status === 401 || status === 403 || !owner) { await drop(); return status === 401 ? "signin" : "refused"; }
  if (!safe) return "refused";
  await chrome.alarms.create("send", { delayInMinutes: 1, periodInMinutes: 1 });
  return "waiting";
}

/** Sends what is waiting, oldest first. Stops at the first sign that there is still no way through. */
async function sendWaiting() {
  const left = await alone("helmme-send", async () => {
    for (const h of await kept(WAITING, [])) {
      const { status } = await post(h.item, h.owner);
      if (status === 409) continue; // somebody else is signed in; it keeps waiting for its owner
      if (status !== 200 && !refused(status)) break;
      await change((l) => l.filter((x) => x.item.client_id !== h.item.client_id));
    }
    return kept(WAITING, []);
  });
  if (left.length) await chrome.alarms.create("send", { delayInMinutes: 1, periodInMinutes: 1 });
  else await chrome.alarms.clear("send");
  return left.length;
}

if (typeof module !== "undefined" && module.exports) module.exports = { save, sendWaiting };
