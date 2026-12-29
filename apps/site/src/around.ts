/**
 * Find a save by what else was going on. The same rules as services/api/around/around.go,
 * for the demo on the website. Both must pass services/api/around/testdata/cases.json.
 */
export type How = "around" | "before" | "after";
export type Ask = { want: string; landmark: string; how: How };
export type Save = { id: string; title: string; at: number; score: number };   // at: days since 1970
export type Found = Save & { why: string; mark: string };
export type Stretch = { from: number; to: number; weight: number; marks: Save[] };

const TOGETHER = 10, NEARBY = 7, ONE_SIDED = 14, FLOOR = 0.25;

const JOINS: [RegExp, How][] = [
  [/^(.*?)\b(?:the )?same (?:day|week|month|time) (?:as|that|when)\s+(.+)$/i, "around"],
  [/^(.*?)\b(?:around|about|at) (?:the|that) time (?:of|that|when)?\s*(.+)$/i, "around"],
  [/^(.*?)\bthe (?:day|week|month) (?:that |when )?((?:i|we|my|our)\b.+)$/i, "around"],
  [/^(.*?)\bbefore\s+((?:i|we|my|our)\b.+)$/i, "before"],
  [/^(.*?)\bafter\s+((?:i|we|my|our)\b.+)$/i, "after"],
  [/^(.*?)\b(?:when|while|during)\s+((?:i|we|my|our)\b.+)$/i, "around"],
  [/^(.*?\bsaved.*?)\bbefore\s+(.+)$/i, "before"],
  [/^(.*?\bsaved.*?)\bafter\s+(.+)$/i, "after"],
  [/^(.*?\bsaved.*?)\b(?:during|while)\s+(.+)$/i, "around"],
];
const set = (words: string) => new Set(words.split(" "));
const SMALL = set("a an the this that these those some any i i'm im we my our me us it is was were am are be been did do does had have has of for to from in on at with and or by back just really very so about around");
const WANT = set("find show get give what what's whats which where thing things stuff something anything one ones everything saved save saving kept keep bookmarked happened happening going else reading");
const MARK = set("looking searching trying planning thinking buying getting going doing working reading learning writing starting started busy into still first last new");
const NONE = new Set<string>();

const keep = (text: string, drop: Set<string>) =>
  (text.replaceAll("’", "'").toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).filter((w) => !SMALL.has(w) && !drop.has(w)).join(" ");

/** Splits a question into the thing and the landmark. Null for ordinary searches. */
export function parse(question: string): Ask | null {
  const q = question.replaceAll("’", "'").trim();
  for (const [re, how] of JOINS) {
    const m = re.exec(q);
    if (!m) continue;
    const landmark = keep(m[2] ?? "", MARK) || keep(m[2] ?? "", NONE);
    if (landmark) return { want: keep(m[1] ?? "", WANT), landmark, how };
  }
  return null;
}

/** Groups the landmark's saves into the weeks when the person was busy with it. */
export function stretches(marks: Save[]): Stretch[] {
  const out: Stretch[] = [];
  for (const m of [...marks].sort((a, b) => a.at - b.at)) {
    const last = out.at(-1);
    if (last && m.at - last.to <= TOGETHER) { last.to = m.at; last.weight += m.score; last.marks.push(m); }
    else out.push({ from: m.at, to: m.at, weight: m.score, marks: [m] });
  }
  const most = Math.max(0, ...out.map((s) => s.weight));
  for (const s of out) if (most > 0) s.weight /= most;
  return out;
}

function closeness(how: How, at: number, s: Stretch): number {
  const early = s.from - at, late = at - s.to;
  if (how === "before") return early > 0 ? Math.exp(-early / ONE_SIDED) : 0;
  if (how === "after") return late > 0 ? Math.exp(-late / ONE_SIDED) : 0;
  return Math.exp(-Math.max(0, early, late) / NEARBY);
}

/** Time lifts a save but never hides one, because people remember wrongly. */
export function rank(how: How, wanted: Save[], marks: Save[]): Found[] {
  const best = Math.max(0, ...wanted.map((w) => w.score)), all = stretches(marks);
  return wanted.map((w) => {
    let near = 0, when: Stretch | undefined;
    for (const s of all) { const c = closeness(how, w.at, s) * (0.5 + 0.5 * s.weight); if (c > near) { near = c; when = s; } }
    const [why, mark] = when && near > 0.15 ? reason(w, when.marks) : ["", ""];
    return { ...w, score: (best > 0 ? 0.5 + (0.5 * w.score) / best : 1) * (FLOOR + (1 - FLOOR) * near), why, mark };
  }).sort((a, b) => b.score - a.score);
}

const NUMBERS = ["", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
function reason(w: Save, marks: Save[]): [string, string] {
  let mark: Save | undefined;
  for (const m of marks) if (m.id !== w.id && (!mark || Math.abs(w.at - m.at) < Math.abs(w.at - mark.at))) mark = m;
  if (!mark) return ["", ""];
  const title = mark.title.trim() ? `“${mark.title.trim()}”` : "another save", gap = Math.abs(w.at - mark.at), side = w.at < mark.at ? "before" : "after";
  const when = gap === 0 ? "the same day as" : gap === 1 ? `the day ${side}` : gap <= 10 ? `${NUMBERS[gap]} days ${side}` : gap < 14 ? `${gap} days ${side}` : `${NUMBERS[Math.min(Math.floor(gap / 7), 10)]} weeks ${side}`;
  return [`You saved it ${when} ${title}.`, mark.id];
}
