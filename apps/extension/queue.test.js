const { it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const ITEM = { source_type: "url", raw_ref: "https://example.com", title: "A" };
let kept, alarm, answer, sent, tail;
global.HELMME = "http://helmme.test";
beforeEach(() => { kept = {}; alarm = false; sent = []; tail = {}; });
global.chrome = {
  storage: { local: { get: async (k) => structuredClone({ [k]: kept[k] }), set: async (o) => void Object.assign(kept, structuredClone(o)) } },
  alarms: { create: async () => void (alarm = true), clear: async () => void (alarm = false) },
};
Object.defineProperty(global, "navigator", { configurable: true, value: { locks: { request: (n, run) => (tail[n] = (tail[n] ?? Promise.resolve()).then(run, run)) } } });
global.fetch = async (url, o) => { sent.push({ item: JSON.parse(o.body), owner: o.headers["x-helmme-owner"] }); return answer(sent.at(-1)); };
const yes = (owner) => () => new Response(JSON.stringify({ id: "1" }), { headers: { "x-helmme-owner": owner } });
const no = (status) => () => new Response("no", { status });
const offline = () => { throw new TypeError("offline"); };
const { save, sendWaiting } = require("./queue.js");
const waiting = () => (kept.waiting ?? []).length;

it("saves straight away and remembers whose it was", async () => {
  answer = yes("ama");
  assert.equal(await save(ITEM), "saved");
  assert.equal(waiting(), 0);
  assert.equal(kept.owner, "ama");
});
it("keeps a save without internet, then sends the same ticket once", async () => {
  kept.owner = "ama"; answer = offline;
  assert.equal(await save(ITEM), "waiting");
  assert.equal(waiting(), 1); assert.ok(alarm);
  answer = yes("ama");
  assert.equal(await sendWaiting(), 0);
  assert.equal(sent[0].item.client_id, sent[1].item.client_id);
  assert.ok(Date.parse(sent[1].item.captured_at));
  assert.equal(sent[1].owner, "ama"); assert.equal(alarm, false);
});
it("keeps two saves made at the same moment", async () => {
  kept.owner = "ama"; answer = offline;
  await Promise.all([save(ITEM), save(ITEM)]);
  assert.equal(waiting(), 2);
});
it("a server that is down, and a Wi-Fi sign-in page, are not a save", async () => {
  kept.owner = "ama";
  for (const a of [no(502), () => new Response("<html>Welcome to the hotel</html>")]) { answer = a; assert.equal(await save(ITEM), "waiting"); }
  assert.equal(waiting(), 2);
});
it("waits for its own account, and doesn't hold up the others", async () => {
  kept.owner = "ama"; answer = offline; await save(ITEM);
  kept.owner = "kofi"; await save(ITEM);
  answer = (s) => (s.owner === "kofi" ? yes("kofi")() : no(409)());
  assert.equal(await sendWaiting(), 1);
  assert.equal(kept.waiting[0].owner, "ama"); assert.ok(alarm);
});
it("signed out: asks to sign in and keeps nothing; waiting saves stay", async () => {
  kept.owner = "ama"; answer = offline; await save(ITEM);
  answer = no(401);
  assert.equal(await save(ITEM), "signin");
  assert.equal(await sendWaiting(), 1);
});
it("drops what helmme will never take, and never promises a save it can't keep", async () => {
  kept.owner = "ama"; answer = no(400);
  assert.equal(await save(ITEM), "refused"); assert.equal(waiting(), 0);
  kept = {}; answer = offline;
  assert.equal(await save(ITEM), "refused"); assert.equal(waiting(), 0);
});
