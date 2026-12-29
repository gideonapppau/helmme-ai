"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ArrowLeft02Icon, ArrowUpRight01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/icon";
import { None, Pic, Save, Sorry, Sure, Waiting } from "@/components/save";
import { api, fileUrl, send, useLoad } from "@/lib/api";
import { REASONS, displayTitle } from "@/lib/labels";
import { afterTitle, count, day, http, kind, sorry, type Kept } from "@/lib/words";

type Tag = { id: string; name: string };
type Item = Kept & { raw_ref: string; status: string; merged_into: string; original: Record<string, unknown> | null; topics: Tag[] | null; entities: Tag[] | null; asset: { page_count: number | null; mime: string } | null; content: string; truncated: boolean };

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), router = useRouter();
  const { data: s, failed, loading, again } = useLoad<Item>(`/items/${id}`), near = useLoad<{ related: (Kept & { reasons: string[] })[] | null }>(`/items/${id}/related`);
  const [all, setAll] = useState(false), [bad, setBad] = useState(""), [copied, setCopied] = useState(false);
  useEffect(() => { fetch("/api/v1/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item_id: id, kind: "opened" }) }).catch(() => {}); }, [id]);
  const back = <div><button type="button" className="text" onClick={() => (history.length > 1 ? router.back() : router.push("/"))}><Icon of={ArrowLeft02Icon} />Back</button></div>;

  if (loading) return <div className="one">{back}<Waiting n={2} /></div>;
  if (failed || !s) return <div className="one">{back}{failed && failed.status !== 404 ? <Sorry again={again}>{sorry(failed, "This save didn’t load.")}</Sorry> : <None title="It isn’t here." pic="acorn" go={["/", "Search for it"]}>This save was deleted, or it belongs to another account.</None>}</div>;

  const note = s.source_type === "text" || s.source_type === "note", photo = s.source_type === "image", link = http(s.raw_ref), upload = s.raw_ref.startsWith("upload/");
  const picked = typeof s.original?.selected_text === "string" ? s.original.selected_text : "", jot = typeof s.original?.note_text === "string" ? s.original.note_text : "";
  // The words start with the title. Don't say that twice.
  const words = (note && !upload ? s.raw_ref : s.content ?? "").trim(), body = !note && words === s.raw_ref ? "" : afterTitle(words, s.title ?? ""), long = body.length > 900;
  const tags = [...(s.topics ?? []).map((t) => ({ ...t, kind: "topic" })), ...(s.entities ?? []).slice(0, 12).map((t) => ({ ...t, kind: "entity" }))].filter((t, i, a) => a.findIndex((b) => b.name.toLowerCase() === t.name.toLowerCase()) === i);
  async function drop(t: { id: string; kind: string }) {
    setBad("");
    try { await send("/corrections", { item_id: id, kind: t.kind, target_id: t.id }); await again(); } catch (e) { setBad(sorry(e, "That didn’t change.")); }
  }
  return (
    <article className="one">
      {back}
      <header>
        {photo ? <img className="photo" src={fileUrl(s.id)} alt={s.title || "The photo you saved"} /> : !note && <Pic of={s} size={44} />}
        <h1>{displayTitle(s)}</h1>
        <p className="soft">{[kind(s.source_type), s.domain, s.asset?.page_count && count(s.asset.page_count, "page"), `saved ${day(s.captured_at).replace(/^[TY]/, (l) => l.toLowerCase())}`].filter(Boolean).join(", ")}</p>
        <div className="row">
          {link && <a className="btn" href={s.raw_ref} target="_blank" rel="noreferrer">Open it<Icon of={ArrowUpRight01Icon} size={20} /></a>}
          {(upload || s.asset) && <a className="btn" href={fileUrl(s.id)} target="_blank" rel="noreferrer">Open the file<Icon of={ArrowUpRight01Icon} size={20} /></a>}
          {(link || (note && !upload)) && <button type="button" className="btn quiet" onClick={async () => { try { await navigator.clipboard.writeText(s.raw_ref); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setBad("Your browser didn’t allow copying."); } }}>{copied ? "Copied" : link ? "Copy the link" : "Copy the note"}</button>}
          <Sure ask="Delete this for good?" yes="Delete" onYes={async () => { try { await api(`/items/${id}`, { method: "DELETE" }); router.replace("/recent"); } catch (e) { setBad(sorry(e, "That didn’t delete.")); } }}>Delete</Sure>
        </div>
      </header>
      {bad && <Sorry>{bad}</Sorry>}
      {s.status === "merged" && s.merged_into && <div className="say row"><span style={{ flex: 1 }}>This was joined with another save.</span><Link className="text" href={`/item/${s.merged_into}`}>See that one</Link><button type="button" className="text" onClick={() => send("/maintenance/unmerge", { ids: [s.id] }).then(again, (e) => setBad(sorry(e, "That didn’t work.")))}>Undo</button></div>}
      {jot && <section className="panel"><h2>Your note</h2><p className="words" style={{ marginTop: 8 }}>{jot}</p></section>}
      {picked && <section className="panel"><h2>The part you picked</h2><p className="words" style={{ marginTop: 8 }}>{picked}</p></section>}
      {body && <section className="stack">{!note && <h2>{photo ? "Words in the photo" : "What it says"}</h2>}<p className={`words${long && !all ? " long" : ""}`}>{body}</p>{long && <div><button type="button" className="btn quiet" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : "Show all of it"}</button></div>}{all && s.truncated && <p className="soft">There’s more than fits here. Open the file for the rest.</p>}</section>}
      {tags.length > 0 && <section className="stack"><div><h2>What it’s about</h2><p className="soft" style={{ marginTop: 6 }}>These are guesses. Take off any that are wrong.</p></div><ul className="chips">{tags.map((t) => <li key={t.id} className="chip with"><Link href={`/?q=${encodeURIComponent(t.name)}`}>{t.name}</Link><button type="button" aria-label={`Take off ${t.name}`} onClick={() => drop(t)}><Icon of={Cancel01Icon} size={17} /></button></li>)}</ul></section>}
      {(near.data?.related?.length ?? 0) > 0 && <section className="stack"><h2>Close to this</h2><ul className="saves">{near.data!.related!.slice(0, 6).map((r) => <Save key={r.id} of={{ ...r, why: r.reasons.map((x) => REASONS[x] ?? x).join(", ") }} />)}</ul></section>}
    </article>
  );
}
