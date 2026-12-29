"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Upload01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/icon";
import { Sure } from "@/components/save";
import { count, day, http, sorry } from "@/lib/words";
import { drop, keep, sendWaiting, useOnline, useWaiting } from "@/lib/waiting";

type Line = { key: number; name: string; state: "busy" | "done" | "here" | "bad"; note?: string; id?: string };
type Note = { bad?: boolean; id?: string; say: string };
const OK = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.md,.markdown,.txt,.docx", MOST = 25 * 1024 * 1024;
const later = (status?: number) => (status === 401 || status === 409 ? "Saved on this device. Sign in again and it goes into helmme." : status ? "Saved on this device. helmme isn’t answering, so it goes in later." : "Saved on this device. It goes into helmme when the internet is back.");

/** The box and the files. The same on the save page and on the page you get without internet. */
export function Saver() {
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState<Note | null>(null);
  const [lines, setLines] = useState<Line[]>([]), [over, setOver] = useState(false);
  const pick = useRef<HTMLInputElement>(null), box = useRef<HTMLTextAreaElement>(null), key = useRef(0);
  useEffect(() => { if (matchMedia("(min-width: 861px)").matches) box.current?.focus(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) { setNote({ bad: true, say: "Paste a link or write something first." }); box.current?.focus(); return; }
    setBusy(true);
    const link = http(t) && !/\s/.test(t), title = link ? t.slice(0, 500) : [...t.split("\n")[0]].slice(0, 80).join("");
    try {
      // As soon as it is safe here, the box is free for the next thing.
      const r = await keep({ title, item: { source_type: link ? "url" : "text", raw_ref: t, title, original: { captured_from: "web" } } }, () => { setText(""); setNote({ say: "Saved." }); setBusy(false); box.current?.focus(); });
      setText((now) => (now === t ? "" : now));
      setNote(r.id ? { say: "Saved.", id: r.id } : { say: later(r.status) });
    } catch (e) {
      setText((now) => now || t);
      setNote({ bad: true, say: sorry(e, "That didn’t save. It’s still in the box, so try again.") });
    }
    setBusy(false);
  }
  async function add(files: File[]) {
    const mine = files.map((f) => ({ f, key: ++key.current }));
    setLines((l) => [...mine.map(({ f, key }) => ({ key, name: f.name, state: "busy" as const })), ...l]);
    const set = (k: number, to: Partial<Line>) => setLines((l) => l.map((x) => (x.key === k ? { ...x, ...to } : x)));
    for (const { f, key } of mine) {
      if (f.size > MOST) { set(key, { state: "bad", note: "Bigger than 25 MB" }); continue; }
      try { const r = await keep({ title: f.name, file: f }); set(key, r.id ? { state: "done", id: r.id } : { state: "here" }); }
      catch (e) { set(key, { state: "bad", note: sorry(e, "helmme can’t read this file") }); }
    }
  }
  return (
    <>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="what">A link or a note</label>
          <textarea ref={box} className="box" id="what" value={text} maxLength={7000} onChange={(e) => { setText(e.target.value); if (note) setNote(null); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(e); }} placeholder="Paste a link, or write what you don’t want to forget" /></div>
        <div className="row"><button className="btn" disabled={busy}>{busy ? "Saving" : "Save"}</button>
          <span role="status" style={{ flex: "1 1 200px" }}>{note && !note.bad && <span className="row"><b>{note.say}</b>{note.id && <Link className="text" href={`/item/${note.id}`}>See it</Link>}</span>}</span></div>
        <div role="alert">{note?.bad && <p className="say bad">{note.say}</p>}</div>
      </form>
      <section className="stack" aria-label="Files">
        <div className={`drop${over ? " on" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
          <Icon of={Upload01Icon} size={34} /><h2>Photos and files</h2><p className="soft">Drop them here. PDFs, pictures, Word files and plain text, up to 25 MB each.</p>
          <button type="button" className="btn quiet" onClick={() => pick.current?.click()}>Choose files</button>
          <input ref={pick} type="file" multiple accept={OK} hidden onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </div>
        <ul className="files" aria-live="polite">{lines.map((l) => <li key={l.key} className={l.state === "bad" ? "bad" : undefined}><span>{l.name}</span><span>{l.state === "busy" ? "Saving" : l.state === "bad" ? l.note : l.state === "here" ? "Saved on this device" : l.id ? <Link href={`/item/${l.id}`}>Saved</Link> : "Saved"}</span></li>)}</ul>
      </section>
    </>
  );
}

/** What is still only on this device. Shows nothing when everything has gone in. */
export function StillHere() {
  const list = useWaiting(), online = useOnline(), [busy, setBusy] = useState(false);
  if (!list.length) return null;
  return (
    <section className="stack" id="waiting" aria-labelledby="waiting-title">
      <div className="head"><div><h2 id="waiting-title">Only on this device</h2><p>{online ? "These haven’t gone into helmme yet. It keeps trying while a helmme page is open." : "These go into helmme the next time you open it with internet."}</p></div>
        {online && <button type="button" className="text" disabled={busy} onClick={async () => { setBusy(true); await sendWaiting().catch(() => {}); setBusy(false); }}>{busy ? "Sending" : "Send now"}</button>}</div>
      <ul className="rows">{list.map((h) => <li key={h.id}><div><h3>{h.title}</h3><p>{h.problem ?? `Saved ${day(h.at).replace(/^[TY]/, (l) => l.toLowerCase())}`}</p></div><Sure ask="Delete it for good?" yes="Delete" onYes={() => drop(h.id)}>Delete<span className="hush"> {h.title}</span></Sure></li>)}</ul>
    </section>
  );
}

/** One line at the top of every page: no internet, saves on their way, or saves that just went in. */
export function Status({ who }: { who: string }) {
  const list = useWaiting(), online = useOnline(), [sent, setSent] = useState(0), n = list.length;
  useEffect(() => {
    const yes = (e: Event) => { setSent((e as CustomEvent<number>).detail); setTimeout(() => setSent(0), 7000); };
    const go = () => { if (navigator.onLine && document.visibilityState === "visible") sendWaiting().catch(() => {}); };
    addEventListener("helmme-sent", yes);
    addEventListener("online", go);
    document.addEventListener("visibilitychange", go);
    go();
    return () => { removeEventListener("helmme-sent", yes); removeEventListener("online", go); document.removeEventListener("visibilitychange", go); };
  }, [who]);
  // The browser can say "online" while helmme can't be reached, so keep trying while something waits.
  const trying = list.some((h) => !h.problem);
  useEffect(() => {
    if (!trying) return;
    const t = setInterval(() => { if (navigator.onLine) sendWaiting().catch(() => {}); }, 20_000);
    return () => clearInterval(t);
  }, [trying]);
  return (
    <div role="status">{!online ? <p className="line">No internet. You can still save.{n > 0 && ` ${count(n, "save")} on this device.`} <Link href="/offline">Save something</Link></p>
      : n > 0 ? <p className="line">{n === 1 ? "1 save is" : `${n} saves are`} only on this device. <Link href="/save#waiting">See {n === 1 ? "it" : "them"}</Link></p>
      : sent > 0 ? <p className="line good">{sent === 1 ? "Your save is" : `Your ${sent} saves are`} in helmme now.</p> : null}</div>
  );
}
