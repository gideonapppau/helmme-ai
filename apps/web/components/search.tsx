"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bookmark01Icon, Cancel01Icon, Search01Icon, SparklesIcon } from "@hugeicons/core-free-icons";
import { fastPath } from "@helmme/context-engine";
import { api, send, useLoad } from "@/lib/api";
import { CLAIM_WORDS, displayTitle } from "@/lib/labels";
import { KINDS, count, sorry, type Kept } from "@/lib/words";
import { Icon } from "./icon";
import { None, Save, Sorry, Waiting } from "./save";

type View = { id: string; name: string; query_text: string; count: number; new: number };
type Found = { q: string; hits: Kept[]; relaxed: boolean } | { q: string; failed: unknown };
type Written = { id: string; summary: string | null; note?: string; evidence?: Kept[]; claims?: { text: string; status: string; sources?: string[]; rejected?: boolean }[] };

export function Search() {
  const router = useRouter(), q = (useSearchParams().get("q") ?? "").trim();
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(q), [found, setFound] = useState<Found | null>(null), [only, setOnly] = useState(""), [turn, setTurn] = useState(0);
  const [wantsAnswer, setWantsAnswer] = useState(false);
  const views = useLoad<{ views: View[] }>("/queries");

  // The question lives in the address, so Back returns to it and a refresh keeps it.
  useEffect(() => { setText(q); setOnly(""); }, [q]);
  useEffect(() => {
    if (!q) return;
    let on = true;
    setFound(null);
    setWantsAnswer(["SYNTHESIS", "COMPARE"].includes(fastPath(q) ?? ""));
    send<{ hits: Kept[] | null; relaxed: boolean }>("/search", { query: q, limit: 30 }).then((r) => on && setFound({ q, hits: r.hits ?? [], relaxed: r.relaxed }), (failed) => on && setFound({ q, failed }));
    // When the plain rules can't tell what a question wants, the judge has a look. The search never waits for it.
    if (!fastPath(q)) fetch("/api/route-query", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: q }) }).then((r) => (r.ok ? r.json() : null)).then((j) => on && j?.needsSynthesis && setWantsAnswer(true)).catch(() => {});
    return () => { on = false; };
  }, [q, turn]);
  useEffect(() => { if (!q && matchMedia("(min-width: 861px)").matches) box.current?.focus({ preventScroll: true }); }, [q]);

  // Up and down move through the results.
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const links = [...document.querySelectorAll<HTMLElement>(".saves h3 a")], at = links.indexOf(document.activeElement as HTMLElement);
      if (!links.length || (at < 0 && document.activeElement !== box.current)) return;
      e.preventDefault();
      const to = at + (e.key === "ArrowDown" ? 1 : -1);
      (to < 0 ? box.current : links[Math.min(to, links.length - 1)])?.focus();
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const go = (to: string) => { const t = to.trim(); if (t === q) setTurn((n) => n + 1); else router.push(t ? `/?q=${encodeURIComponent(t)}` : "/"); };
  const hits = found && found.q === q && "hits" in found ? found.hits : null;
  const kinds = hits ? [...new Set(hits.map((h) => KINDS[h.source_type]?.many ?? "Files"))] : [];
  const shown = hits?.filter((h) => !only || (KINDS[h.source_type]?.many ?? "Files") === only);
  const kept = views.data?.views.find((v) => v.query_text === q);

  return (
    <div className="home">
      {q ? <h1 className="hush">Results for {q}</h1> : <h1>What are you<br />looking for?</h1>}
      <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); go(text); }}>
        <Icon of={Search01Icon} size={26} />
        <label className="hush" htmlFor="find">Search your saves</label>
        <input ref={box} id="find" type="search" enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={q ? "" : "The recipe from when I was moving house"} />
        {text && <button type="button" className="x" aria-label="Clear" onClick={() => { setText(""); router.push("/"); box.current?.focus(); }}><Icon of={Cancel01Icon} size={20} /></button>}
        <button className="btn" aria-label="Search"><Icon of={Search01Icon} size={20} /><span>Search</span></button>
      </form>

      {!q && (views.data?.views.length ?? 0) > 0 && <Kept views={views.data!.views} again={views.again} />}
      {!q ? <Start /> : (
        <section className="stack" aria-label="Results">
          {found && found.q === q && "failed" in found && <Sorry again={() => setTurn((n) => n + 1)}>{sorry(found.failed, "The search didn’t work.")}</Sorry>}
          {!found && <Waiting />}
          {hits && hits.length > 0 && (
            <>
              <div className="head">
                <p className="soft" role="status" style={{ margin: 0 }}>{(found as { relaxed: boolean }).relaxed ? "Nothing matches every word. These are the closest." : `Found ${count(hits.length, "save")}.`}</p>
                {kept ? <span className="soft">You’re keeping this search</span> : <button type="button" className="text" onClick={async () => { await send("/queries", { name: q, query_text: q }).catch(() => {}); views.again(); }}><Icon of={Bookmark01Icon} size={19} />Keep this search</button>}
              </div>
              {kinds.length > 1 && <div className="chips" role="group" aria-label="Show only">{["", ...kinds].map((k) => <button key={k} type="button" className="chip" aria-pressed={only === k} onClick={() => setOnly(k)}>{k || "Everything"}</button>)}</div>}
              <Answer key={`${q}${turn}`} q={q} offer={hits.length > 1 || wantsAnswer} now={wantsAnswer} />
              <ol className="saves">{shown!.map((h, i) => <Save key={h.id} of={h} first={i === 0 && !only} bit />)}</ol>
            </>
          )}
          {hits?.length === 0 && <None title="Nothing like that yet." pic="acorn">Try fewer words, or say what else was going on when you saved it.</None>}
        </section>
      )}
    </div>
  );
}

function Kept({ views, again }: { views: View[]; again: () => void }) {
  return (
    <ul className="chips" aria-label="Searches you kept">
      {views.map((v) => (
        <li key={v.id} className="chip with">
          <Link href={`/?q=${encodeURIComponent(v.query_text)}`} onClick={() => { send(`/queries/${v.id}/open`).then(again, () => {}); }}>{v.name}{v.new > 0 && <> <b>{v.new} new</b></>}</Link>
          <button type="button" aria-label={`Stop keeping ${v.name}`} onClick={() => api(`/queries/${v.id}`, { method: "DELETE" }).then(again, () => {})}><Icon of={Cancel01Icon} size={17} /></button>
        </li>
      ))}
    </ul>
  );
}

/** Before you ask: something old that fits what you're saving now, then the latest saves. */
function Start() {
  const recent = useLoad<{ items: Kept[] }>("/recent"), old = useLoad<{ items: (Kept & { reason: string })[] }>("/resurface");
  if (recent.loading) return <div className="block"><Waiting many n={4} /></div>;
  if (recent.failed) return <Sorry again={recent.again}>{sorry(recent.failed, "Your saves didn’t load.")}</Sorry>;
  if (!recent.data?.items.length) return <None title="Nothing saved yet." go={["/save", "Save the first thing"]}>Paste a link, write a note or drop in a file. You can also <Link href="/connections">bring what you’ve already saved</Link> somewhere else.</None>;
  return (
    <>
      {(old.data?.items.length ?? 0) > 0 && <section className="block"><h2>You saved this a while ago</h2><ul className="saves">{old.data!.items.map((s) => <Save key={s.id} of={{ ...s, why: s.reason }} />)}</ul></section>}
      <section className="block"><div className="head"><h2>Saved lately</h2><Link className="text" href="/recent">See more</Link></div><ul className="saves many">{recent.data.items.slice(0, 4).map((s) => <Save key={s.id} of={s} tall />)}</ul></section>
    </>
  );
}

/** A written answer from your own saves. Every numbered mark points to the save it came from. */
function Answer({ q, offer, now }: { q: string; offer: boolean; now: boolean }) {
  const [got, setGot] = useState<Written | null>(null), [state, setState] = useState<"" | "busy" | "bad">("");
  async function write() {
    setState("busy");
    try { setGot(await send<Written>("/synthesize", { query: q })); setState(""); } catch { setState("bad"); }
  }
  async function wrong(i: number) {
    try { await send(`/synthesis/${got!.id}/claims`, { index: i, rejected: true }, "PATCH"); } catch { return; }
    setGot({ ...got!, claims: got!.claims!.map((c, n) => (n === i ? { ...c, rejected: true } : c)) });
  }
  if (!offer) return null;
  if (state === "busy") return <p className="say" role="status">Reading your saves.</p>;
  if (state === "bad") return <Sorry again={write}>The answer didn’t work.</Sorry>;
  if (!got) return <div><button type="button" className={`btn${now ? "" : " quiet"}`} onClick={write}><Icon of={SparklesIcon} size={20} />Write an answer from these</button></div>;
  const from = got.evidence ?? [];
  const cite = (t: string) => t.split(/(\[\d+\])/g).map((p, i) => { const s = from[Number(/^\[(\d+)\]$/.exec(p)?.[1]) - 1]; return s ? <Link key={i} href={`/item/${s.id}`} aria-label={`From ${displayTitle(s)}`}>{p}</Link> : p; });
  return (
    <article className="panel stack">
      {got.summary ? got.summary.split("\n\n").map((p, i) => <p key={i} className="words">{cite(p)}</p>) : <p>{got.note || "There wasn’t enough in your saves to write an answer."}</p>}
      {(got.claims?.length ?? 0) > 0 && (
        <ul className="rows">{got.claims!.map((c, i) => <li key={i}><div><p style={{ color: "inherit", textDecoration: c.rejected ? "line-through" : undefined }}>{c.text}</p><p>{c.rejected ? "You said this is wrong" : c.status === "backed" ? "Your saves say this" : (CLAIM_WORDS[c.status] ?? c.status).replace(/^./, (l) => l.toUpperCase())}</p></div>{!c.rejected && <button type="button" className="text" onClick={() => wrong(i)}>This is wrong</button>}</li>)}</ul>
      )}
      {from.length > 0 && <div><h3>Written from</h3><ol>{from.map((s, i) => <li key={s.id}><Link className="text" href={`/item/${s.id}`}>{i + 1}. {displayTitle(s)}</Link></li>)}</ol></div>}
    </article>
  );
}
