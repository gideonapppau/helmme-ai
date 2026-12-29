// Lets helmme open without internet. It keeps one page on the device, /offline, and what that page needs.
// Nobody's saves or pages are kept here: those only ever come from the network.
const BOX = "helmme-offline", PAGE = "/offline";
const PARTS = /\/_next\/static\/[^"'\\\s)]+/g;

async function fill() {
  const r = await fetch(PAGE, { cache: "reload", credentials: "omit" });
  if (!r.ok || r.redirected) return;
  const box = await caches.open(BOX), html = await r.clone().text(), old = await box.match(PAGE);
  if (old && (await old.text()) === html) return;
  const need = new Set(html.match(PARTS) ?? []);
  for (const css of [...need].filter((u) => u.includes(".css"))) for (const u of (await (await fetch(css)).text()).match(PARTS) ?? []) need.add(u);
  await box.addAll([...need]);
  // The page goes in last, so it is never there without its parts.
  await box.put(PAGE, r);
  for (const k of await box.keys()) { const p = new URL(k.url).pathname; if (p !== PAGE && ![...need].some((u) => u.split("?")[0] === p)) await box.delete(k); }
}
addEventListener("install", (e) => e.waitUntil(fill().then(() => skipWaiting())));
addEventListener("activate", (e) => e.waitUntil(clients.claim()));
// A new version of helmme changes the page's parts, so each visit checks.
addEventListener("message", (e) => { if (e.data === "check") e.waitUntil(fill().catch(() => {})); });

addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    const instead = async () => {
      if (u.pathname !== PAGE) return Response.redirect(`${PAGE}?from=${encodeURIComponent(u.pathname + u.search)}`);
      return (await caches.match(PAGE, { ignoreSearch: true })) ?? Response.error();
    };
    e.respondWith(fetch(e.request).then((r) => ([502, 503, 504].includes(r.status) ? instead() : r), instead));
  } else if (u.pathname.startsWith("/_next/static/")) e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request)));
});
