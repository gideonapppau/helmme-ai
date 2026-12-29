"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, send, useLoad } from "@/lib/api";
import { KINDS, count, sorry, type Kept } from "@/lib/words";
import { None, Save, Sorry, Sure, Waiting } from "./save";

const VIEWS = { all: "Everything", sources: "Kinds", topics: "Topics", people: "People", projects: "Projects", collections: "Kept searches" } as const;
const EMPTY: Record<string, [string, string]> = {
  sources: ["Nothing saved yet.", "Links, notes and photos are counted here."],
  topics: ["No topics yet.", "helmme works them out from what you save."],
  people: ["No people yet.", "Names that come up in your saves are listed here."],
  projects: ["No projects yet.", "A project gathers saves about one thing you’re working on. helmme can suggest some from your topics."],
  collections: ["No kept searches yet.", "Search for something, then choose “Keep this search”. It shows you when something new fits."],
};
type Group = { id?: string; name: string; count: number; status?: string; query_text?: string };

export function Archive() {
  const router = useRouter(), asked = useSearchParams().get("view") ?? "all", view = asked in VIEWS ? asked : "all";
  const { data, failed, loading, again } = useLoad<{ items?: Kept[]; groups?: Group[] }>(`/archive?view=${view}`);
  const [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const months = new Map<string, Kept[]>();
  for (const s of data?.items ?? []) { const d = new Date((s.captured_at ?? "").slice(0, 10)), m = Number.isNaN(+d) ? "Earlier" : d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }); months.set(m, [...(months.get(m) ?? []), s]); }
  // Kinds and one-word topics narrow the search. Anything longer is searched as words.
  const to = (g: Group) => (view === "sources" ? `source:${g.name === "note" ? "text" : g.name}` : view === "topics" && !/\s/.test(g.name) ? `topic:${g.name}` : g.query_text ?? g.name);

  async function suggest() {
    setBusy(true);
    try { await send("/projects/suggest"); setNote("Those are all the suggestions for now."); await again(); } catch (e) { setNote(sorry(e, "That didn’t work.")); }
    setBusy(false);
  }
  return (
    <div className="stack">
      <div className="head"><div><h1>Archive</h1><p>Everything you’ve kept. There are no folders to fill in.</p></div></div>
      <nav className="chips" aria-label="Ways to look">{Object.entries(VIEWS).map(([v, name]) => <Link key={v} className="chip" href={v === "all" ? "/archive" : `/archive?view=${v}`} aria-current={v === view ? "page" : undefined} scroll={false}>{name}</Link>)}</nav>
      {loading ? <Waiting many={view === "all"} n={view === "all" ? 8 : 3} /> : failed ? <Sorry again={again}>{sorry(failed, "The archive didn’t load.")}</Sorry>
        : view === "all" ? (months.size ? <div>{[...months].map(([m, saves]) => <section key={m} className="when"><h2>{m}</h2><ul className="saves many">{saves.map((s) => <Save key={s.id} of={s} tall />)}</ul></section>)}{data!.items!.length === 100 && <p className="soft" style={{ marginTop: 24 }}>These are the latest 100. Search finds the older ones.</p>}</div>
          : <None title="Nothing saved yet." go={["/save", "Save the first thing"]}>The archive fills up as you save things.</None>)
        : !data?.groups?.length ? <None title={EMPTY[view][0]} pic="acorn">{EMPTY[view][1]}</None>
        : <ul className="rows slim">{data.groups.map((g) => (
            <li key={g.id ?? g.name}>
              <div>{g.status === "suggested" ? <b>{g.name}</b> : <Link className="go" href={`/?q=${encodeURIComponent(to(g))}`}>{view === "sources" ? KINDS[g.name]?.many ?? g.name : g.name}</Link>}<p>{count(g.count, "save")}{g.status === "suggested" && ". helmme suggested this"}</p></div>
              {g.status === "suggested" && <button type="button" className="btn quiet" onClick={() => send(`/projects/${g.id}/confirm`).then(again, () => {})}>Keep it</button>}
              {(view === "projects" || view === "collections") && (g.status === "suggested"
                ? <button type="button" className="text" onClick={() => api(`/projects/${g.id}`, { method: "DELETE" }).then(again, () => {})}>No thanks</button>
                : <Sure ask="Remove it? The saves stay." yes="Remove" onYes={() => api(`/${view === "projects" ? "projects" : "queries"}/${g.id}`, { method: "DELETE" }).then(again, () => {})}>Remove</Sure>)}
            </li>))}</ul>}
      {view === "projects" && !loading && !failed && <div className="row"><button type="button" className="btn" disabled={busy} onClick={suggest}>{busy ? "Looking" : "Suggest projects"}</button>{note && <p className="soft" role="status">{note}</p>}</div>}
      {asked !== view && <button type="button" className="text" onClick={() => router.replace("/archive")}>See everything</button>}
    </div>
  );
}
