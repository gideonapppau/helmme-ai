import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse, rank, type How, type Save } from "../src/around.ts";
import { find } from "../src/saves.ts";

const c = JSON.parse(readFileSync(new URL("../../../services/api/around/testdata/cases.json", import.meta.url), "utf8"));
const saves = new Map<string, Save>(c.saves.map((s: { id: string; title: string; at: string }) => [s.id, { id: s.id, title: s.title, at: Date.parse(s.at) / 864e5, score: 1 }]));

test("questions with a landmark are split", () => { for (const { q, ...want } of c.ask) assert.deepEqual(parse(q), want, q); });
test("ordinary searches are left alone", () => { for (const q of c.ordinary) assert.equal(parse(q), null, q); });
test("the order and the reason match the server", () => {
  for (const x of c.rank as { how: How; wanted: Record<string, number>; marks: string[]; first: string; why: string; mark: string; count: number }[]) {
    const got = rank(x.how, Object.entries(x.wanted).map(([id, score]) => ({ ...saves.get(id)!, score })), x.marks.map((id) => saves.get(id)!));
    assert.equal(got.length, x.count);
    assert.deepEqual([got[0]!.id, got[0]!.why, got[0]!.mark], [x.first, x.why, x.mark]);
  }
});
test("the questions on the page find what the page says", () => {
  for (const [q, id] of [["that rice recipe from when I was looking for a flat", "jollof"], ["rice recipe", "party"], ["the song from around the time of my exam", "song"], ["the shoes I saved after my job interview", "shoes"], ["what was I saving when I was planning the wedding", "cake"]]) assert.equal(find(q!)[0]?.id, id, q);
  assert.deepEqual(find("submarine"), []);
});
