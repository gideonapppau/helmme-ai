import { find, kept, look, SAVES, type Kept } from "./saves.ts";
import { searchBox } from "./box.ts";

const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const MONTHS = "January February March April May June July August September October November December".split(" ");
const date = (day: string) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

/** One save as a card. Everything goes in as text, never as HTML. */
function card(s: Kept, why = ""): HTMLElement {
  const el = document.createElement("div"), body = document.createElement("div"), b = document.createElement("b"), p = document.createElement("p");
  el.className = `save ${s.picture ?? s.kind.toLowerCase()}`;
  if (s.picture) { const img = new Image(640, 640); img.loading = "lazy"; img.src = `/3d/${s.picture}.webp`; img.alt = ""; const box = document.createElement("i"); box.append(img); el.append(box); }
  else { const box = document.createElement("i"); box.textContent = s.kind; el.append(box); }
  b.textContent = s.title;
  p.textContent = why || `Saved on ${date(s.day)}`;
  body.append(b, p);
  el.append(body);
  return el;
}

/* The search */
const answer = $("#answer");
const ask = searchBox((q) => {
  const found = find(q);
  document.querySelectorAll<HTMLElement>("[data-save]").forEach((el) => el.classList.toggle("on", el.dataset.save === found[0]?.id));
  if (!q.trim()) return answer.replaceChildren();
  if (!found.length) { const p = document.createElement("p"); p.className = "none"; p.textContent = "There’s nothing like that in these examples. Try the flat, the cake or the song."; return answer.replaceChildren(p); }
  const [first, ...rest] = found.map((f) => ({ f, s: kept(f.id)! }));
  const more = document.createElement("p");
  more.className = "more";
  more.textContent = rest.length ? `Then: ${rest.slice(0, 2).map((r) => r.s.title).join(", ")}` : "";
  answer.replaceChildren(card(first!.s, first!.f.why), more);
});

/* The line of time. It asks the same search three ways. */
const LINE = ["visa", "flat2", "jollof", "chair"];
function line(how: string) {
  const q = { around: "what was I saving when I was looking for a flat", before: "what I saved before I looked for a flat", after: "what I saved after I looked for a flat" }[how] ?? "";
  const { found, when } = look(q), marks = when.flatMap((w) => w.marks.map((m) => m.id));
  const near = new Map(found.map((f) => [f.id, f.score])), best = found.filter((f) => LINE.includes(f.id))[0]?.id;
  $("#line").replaceChildren(...LINE.map((id) => {
    const s = kept(id)!, li = document.createElement("li"), img = new Image(640, 640), b = document.createElement("b"), span = document.createElement("span");
    img.loading = "lazy"; img.src = `/3d/${s.picture}_clean.webp`; img.alt = "";   // "lazy" has to come before the address
    b.textContent = s.title; span.textContent = date(s.day);
    li.className = marks.includes(id) ? "mark" : id === best ? "best" : (near.get(id) ?? 0) > 0.6 ? "" : "far";
    li.append(img, b, span);
    return li;
  }));
}
document.querySelectorAll<HTMLElement>("[data-how]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("[data-how]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  line(b.dataset.how!);
}));
line("around");

/* The phone */
const FLAT = "something for the new flat";
$("#phone-q").textContent = FLAT;
$("#rows").replaceChildren(...find(FLAT).slice(0, 3).map((x) => x.id).map((id, i) => { const li = document.createElement("li"), s = kept(id)!; li.className = i ? "" : "on"; const c = card(s); c.querySelector("p")!.textContent = date(s.day); li.append(c); return li; }));

/* Save something: he buries it, and the search at the top can find it. */
$("#save").addEventListener("submit", (e) => {
  e.preventDefault();
  const box = $<HTMLInputElement>("#thing"), title = box.value.trim(), note = $("#saved");
  if (!title) { note.textContent = "Type something first."; return box.focus(); }
  const now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  SAVES.push({ id: `mine${SAVES.length}`, kind: "Note", title, text: "You saved this here.", day });
  const nut = new Image(260, 260), n = $("#nuts").childElementCount;
  nut.src = "/3d/acorn.webp"; nut.alt = "";
  nut.style.cssText = `left:${[24, 66, 44, 80, 12, 55][n % 6]}%;bottom:${[13, 11, 6, 19, 20, 14][n % 6]}%;rotate:${(n * 67) % 360}deg`;
  if (n < 6) $("#nuts").append(nut);
  const again = document.createElement("button");
  again.type = "button"; again.className = "link"; again.textContent = "Now find it";
  again.addEventListener("click", () => { ask(title); scrollTo({ top: 0 }); });
  note.replaceChildren("Saved. ", again);
  box.value = "";
});

/* Saving without internet: it waits on the device, then goes in. */
const net = $<HTMLInputElement>("#net"), THINGS: Kept[] = [{ id: "jacket", kind: "Photo", title: "The jacket in the window", text: "", day: "2026-08-19" }, kept("guests")!, kept("cake")!];
const held: Kept[] = [THINGS[0]!];
function shelf() {
  $("#held").replaceChildren(...held.map((s) => { const li = document.createElement("li"); li.className = net.checked ? "in" : ""; li.append(card(s, net.checked ? "Saved" : "Waiting on this device")); return li; }));
  $("#held-say").textContent = net.checked ? "Everything is saved." : `${held.length} waiting on this device.`;
  $<HTMLButtonElement>("#hold").disabled = held.length === THINGS.length;
}
net.addEventListener("change", shelf);
$("#hold").addEventListener("click", () => { const next = THINGS[held.length]; if (next) held.push(next); shelf(); });
shelf();

/* A written answer: each number shows the save it came from. */
const marks = [...document.querySelectorAll<HTMLElement>("[data-from]")];
function from(id: string) {
  marks.forEach((m) => m.setAttribute("aria-pressed", String(m.dataset.from === id)));
  $("#from").replaceChildren(card(kept(id)!));
}
marks.forEach((m) => m.addEventListener("click", () => from(m.dataset.from!)));
from("flat2");

/* An old save that fits, and guesses anybody can take off. */
$(".back").append(card(kept("jollof")!, "You just saved “Party rice for fifty people”. You kept this one in March."));
$("#guesses").append(card(kept("jollof")!), ...["Rice", "Cooking", "Firefighting"].map((g) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "guess-chip"; b.textContent = g; b.setAttribute("aria-label", `Take off ${g}`);
  b.addEventListener("click", () => { const next = (b.nextElementSibling ?? b.previousElementSibling) as HTMLElement; b.remove(); if (next.matches("button")) next.focus(); });
  return b;
}));

/* The waiting list. The web server passes /api/want on to where it's kept (deploy/Caddyfile). */
const want = $<HTMLFormElement>("#want"), wrong = $("#want-note"), who = $<HTMLInputElement>("#name"), phone = $<HTMLInputElement>("#phone");
want.addEventListener("input", () => { wrong.textContent = ""; [who, phone].forEach((i) => i.removeAttribute("aria-invalid")); });
want.addEventListener("submit", async (e) => {
  e.preventDefault();
  const stop = (text: string, at?: HTMLInputElement) => { wrong.textContent = text; at?.setAttribute("aria-invalid", "true"); at?.focus(); };
  const name = who.value.trim(), number = phone.value.trim(), button = want.querySelector("button")!;
  if (!name) return stop("Please write your name. A nickname is fine.", who);
  if (number.replace(/\D/g, "").length < 9) return stop("That number looks too short. Try it like 024 123 4567.", phone);
  button.disabled = true;
  try {
    const r = await fetch("/api/want", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ app: "helmme", name, phone: number }), signal: AbortSignal.timeout(15_000) });
    if (r.ok) { want.hidden = true; $("#told").hidden = false; return $("#told h3").focus(); }
    stop(((await r.json()) as { wrong?: string }).wrong ?? "That didn’t send. Please try again.", r.status === 400 ? phone : undefined);
  } catch { stop("That didn’t send. Check your internet and try again."); }
  finally { button.disabled = false; }
});
