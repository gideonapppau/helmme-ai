import { parse, rank, stretches, type Ask, type Found, type Save, type Stretch } from "./around.ts";

export type Kept = { id: string; kind: "Link" | "Note" | "PDF" | "Photo"; title: string; text: string; day: string; picture?: string };

/** Example saves for the demo. They aren't anybody's. */
export const SAVES: Kept[] = [
  { id: "fried", kind: "Link", title: "Fried rice in one pot", text: "A quick rice recipe for a weeknight.", day: "2025-11-04" },
  { id: "visa", kind: "PDF", title: "Visa form", text: "Travel visa application. Two photos on a white background.", day: "2026-03-02", picture: "passport" },
  { id: "flat1", kind: "Link", title: "Cheap flat in Adenta", text: "One bedroom, small kitchen, water every day.", day: "2026-03-08" },
  { id: "flat2", kind: "Link", title: "Two-bedroom flat in Madina", text: "Close to the market. Ask about the light bill.", day: "2026-03-10", picture: "flat" },
  { id: "jollof", kind: "Link", title: "Jollof that doesn’t burn", text: "Lower the heat once the rice goes in. A recipe for four.", day: "2026-03-12", picture: "bowl" },
  { id: "chair", kind: "Photo", title: "Yellow chair", text: "For the new sitting room.", day: "2026-03-30", picture: "chair" },
  { id: "exam", kind: "PDF", title: "Past questions for the exam", text: "Five years of questions with answers.", day: "2026-05-18" },
  { id: "quote", kind: "Note", title: "Start before you’re ready", text: "A quote I heard at 1 AM.", day: "2026-05-20" },
  { id: "song", kind: "Note", title: "The song from the taxi", text: "It goes la la la, then a trumpet.", day: "2026-05-22" },
  { id: "job", kind: "Link", title: "What to wear to a job interview", text: "Iron the shirt the night before.", day: "2026-06-09" },
  { id: "shoes", kind: "Photo", title: "Black shoes that don’t squeak", text: "Size 43. Ask for the price.", day: "2026-06-11" },
  { id: "guests", kind: "Note", title: "Wedding guest list", text: "Auntie Esi says she’s bringing six people.", day: "2026-08-14" },
  { id: "cake", kind: "Photo", title: "Cake with three layers", text: "Vanilla at the bottom.", day: "2026-08-17" },
  { id: "party", kind: "Link", title: "Party rice for fifty people", text: "Rice recipe with pot sizes and rice timings for a crowd.", day: "2026-08-20" },
];

export const dayNumber = (day: string) => Math.round(Date.parse(day) / 864e5);
export const kept = (id: string) => SAVES.find((s) => s.id === id);
const PLAIN = new Set("a an the this that these those some any i my me it is was were for to from in on at with and or by of what where which find show saved save".split(" "));
const stem = (w: string) => w.replace(/(?:ies)$/, "y").replace(/(?:es|s|ing|ed)$/, "");
const words = (t: string) => (t.toLowerCase().replaceAll("’", "'").match(/[\p{L}\p{N}']+/gu) ?? []).filter((w) => !PLAIN.has(w) && w.length > 1).map(stem);

/** A small word search for the demo. The app uses its database for this part. */
function byWords(text: string): Save[] {
  const want = words(text), all = SAVES.map((s) => {
    const title = words(s.title), body = words(s.text);
    const hits = want.map((w) => title.filter((t) => t === w).length * 2 + body.filter((t) => t === w).length);
    return { save: { id: s.id, title: s.title, at: dayNumber(s.day), score: hits.reduce((a, b) => a + b, 0) }, every: hits.every(Boolean) };
  }).filter((x) => x.save.score > 0);
  const strict = all.filter((x) => x.every);
  return (strict.length ? strict : all).map((x) => x.save).sort((a, b) => b.score - a.score);
}

export type Look = { ask: Ask | null; marks: Save[]; when: Stretch[]; found: Found[] };
/** The whole search with its workings, for the How it works page. */
export function look(question: string): Look {
  const ask = parse(question), marks = ask ? byWords(ask.landmark) : [];
  if (ask && marks.length) {
    const when = stretches(marks), isMark = new Set(marks.map((m) => m.id));
    const wanted = ask.want ? byWords(ask.want) : SAVES.filter((s) => !isMark.has(s.id)).map((s) => ({ id: s.id, title: s.title, at: dayNumber(s.day), score: 1 })).filter((s) => when.some((w) => s.at >= w.from - 21 && s.at <= w.to + 21));
    if (wanted.length) return { ask, marks, when, found: rank(ask.how, wanted, marks) };
  }
  return { ask: null, marks: [], when: [], found: byWords(question).map((s) => ({ ...s, why: "", mark: "" })) };
}
export const find = (question: string) => look(question).found;
