import { searchBox } from "./box.ts";
import { dayNumber, kept, look, SAVES } from "./saves.ts";

const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const make = (tag: string, text = "", cls = "") => { const el = document.createElement(tag); el.textContent = text; el.className = cls; return el; };
const SHORT = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const first = dayNumber("2025-11-01"), last = dayNumber("2026-08-31"), at = (n: number) => ((n - first) / (last - first)) * 100;
const nice = (n: number) => { const d = new Date(n * 864e5); return `${d.getUTCDate()} ${SHORT[d.getUTCMonth()]}`; };

searchBox((q) => {
  const { ask, marks, when, found } = look(q);
  $("#split").replaceChildren(...(ask
    ? [make("p", "The thing"), make("b", ask.want || "anything", "chip"), make("p", { around: "Around the time of", before: "Before", after: "After" }[ask.how]), make("b", ask.landmark, "chip hot")]
    : [make("p", "There’s no clue about the time in this one, so it’s an ordinary search.")]));

  const line = make("div", "", "months");
  for (let m = 0; m < 10; m++) { const d = Date.UTC(2025, 10 + m, 1) / 864e5, s = make("span", SHORT[(10 + m) % 12]); s.style.left = `${at(d)}%`; line.append(s); }
  for (const w of when) { const s = make("i", "", "stretch"); s.style.left = `${at(w.from) - 1.2}%`; s.style.width = `${at(w.to) - at(w.from) + 2.4}%`; line.append(s); }
  for (const s of SAVES) { const dot = make("i", "", `dot${marks.some((m) => m.id === s.id) ? " hot" : ""}${found[0]?.id === s.id ? " won" : ""}`); dot.style.left = `${at(dayNumber(s.day))}%`; dot.title = s.title; line.append(dot); }
  const w = when.toSorted((a, b) => b.weight - a.weight)[0];
  $("#when").replaceChildren(line, make("p", w ? `You saved ${w.marks.map((m) => `“${m.title}”`).join(" and ")} ${w.from === w.to ? `on ${nice(w.from)}` : `between ${nice(w.from)} and ${nice(w.to)}`}.` : "Nothing to look for here."));

  const top = found.slice(0, 4), most = Math.max(...top.map((f) => f.score), 0.001);
  const rows = top.map((f) => { const li = make("li"), bar = make("i"); bar.style.width = `${(f.score / most) * 100}%`; li.append(make("b", f.title), make("span", f.why || (ask ? `Saved on ${nice(dayNumber(kept(f.id)!.day))}, another time` : `Saved on ${nice(dayNumber(kept(f.id)!.day))}`)), bar); return li; });
  const list = make("ol", "", "ranks");
  list.append(...rows);
  $("#order").replaceChildren(rows.length ? list : make("p", "There’s nothing like that in the example saves."));
});
