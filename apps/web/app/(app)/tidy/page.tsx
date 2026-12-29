"use client";
import Link from "next/link";
import { useState } from "react";
import { None, Pic, Sorry, Sure, Waiting } from "@/components/save";
import { api, send, useLoad } from "@/lib/api";
import { DUP_REASONS, displayTitle } from "@/lib/labels";
import { day, sorry, type Kept } from "@/lib/words";

type Group = { reason: string; items: Kept[] };
export default function Tidy() {
  const { data, failed, loading, again } = useLoad<{ groups: Group[] | null }>("/maintenance/duplicates");
  const [last, setLast] = useState<string[] | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false);
  async function act(run: () => Promise<unknown>) {
    setBad("");
    setBusy(true);
    try { await run(); await again(); } catch (e) { setBad(sorry(e, "That didn’t work. Nothing changed.")); }
    setBusy(false);
  }
  const groups = data?.groups ?? [];
  return (
    <div className="stack slim">
      <div className="head"><div><h1>Clean up</h1>{groups.length > 0 && <p>These look like the same thing, saved more than once. Joining them keeps the oldest one, and you can undo it.</p>}</div></div>
      <div role="status">{last && <p className="say good row"><span style={{ flex: 1 }}>Joined {last.length + 1} saves into one.</span><button type="button" className="text" onClick={() => act(async () => { await send("/maintenance/unmerge", { ids: last }); setLast(null); })}>Undo</button></p>}</div>
      {bad && <Sorry>{bad}</Sorry>}
      {loading ? <Waiting n={2} /> : failed ? <Sorry again={again}>{sorry(failed, "This page didn’t load.")}</Sorry> : !groups.length ? <None title="Nothing to clean up." pic="acorn">You haven’t saved anything twice.</None>
        : groups.map((g) => (
          <section key={g.items.map((s) => s.id).join()} className="panel stack">
            <h2>{DUP_REASONS[g.reason] ?? "Very similar"}</h2>
            <ul className="rows">{g.items.map((s) => <li key={s.id}><div className="row" style={{ flexWrap: "nowrap", gap: 14 }}><Pic of={s} /><div style={{ minWidth: 0 }}><Link className="go" href={`/item/${s.id}`}>{displayTitle(s)}</Link><p>{[s.domain, day(s.captured_at)].filter(Boolean).join(", ")}</p></div></div><Sure ask="Delete this one?" yes="Delete" onYes={() => act(() => api(`/items/${s.id}`, { method: "DELETE" }))}>Delete</Sure></li>)}</ul>
            <div className="row"><button type="button" className="btn" disabled={busy} onClick={() => act(async () => { const r = await send<{ merged: string[] }>("/maintenance/merge", { ids: g.items.map((s) => s.id) }); setLast(r.merged); })}>Join them</button>
              <button type="button" className="btn quiet" disabled={busy} onClick={() => act(async () => { for (const [i, a] of g.items.entries()) for (const b of g.items.slice(i + 1)) await send("/maintenance/ignore", { a_id: a.id, b_id: b.id }); })}>They’re different</button></div>
          </section>))}
    </div>
  );
}
