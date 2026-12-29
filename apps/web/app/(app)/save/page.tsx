"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Upload01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/icon";
import { send, sendFile } from "@/lib/api";
import { http, sorry } from "@/lib/words";

type Line = { key: number; name: string; state: "busy" | "done" | "bad"; note?: string; id?: string };
const OK = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.md,.markdown,.txt,.docx", MOST = 25 * 1024 * 1024;

export default function SavePage() {
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState<{ bad?: boolean; id?: string; say: string } | null>(null);
  const [lines, setLines] = useState<Line[]>([]), [over, setOver] = useState(false);
  const pick = useRef<HTMLInputElement>(null), box = useRef<HTMLTextAreaElement>(null), key = useRef(0);
  useEffect(() => { if (matchMedia("(min-width: 861px)").matches) box.current?.focus(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) { setNote({ bad: true, say: "Paste a link or write something first." }); box.current?.focus(); return; }
    setBusy(true);
    const link = http(t) && !/\s/.test(t);
    try {
      const r = await send<{ id: string }>("/items", { source_type: link ? "url" : "text", raw_ref: t, title: link ? t.slice(0, 500) : [...t.split("\n")[0]].slice(0, 80).join(""), original: { captured_from: "web" } });
      setText("");
      setNote({ say: "Saved.", id: r?.id });
    } catch (e) { setNote({ bad: true, say: sorry(e, "That didn’t save. It’s still in the box, so try again.") }); }
    setBusy(false);
    box.current?.focus();
  }
  async function add(files: File[]) {
    const mine = files.map((f) => ({ f, key: ++key.current }));
    setLines((l) => [...mine.map(({ f, key }) => ({ key, name: f.name, state: "busy" as const })), ...l]);
    const set = (k: number, to: Partial<Line>) => setLines((l) => l.map((x) => (x.key === k ? { ...x, ...to } : x)));
    for (const { f, key } of mine) {
      if (f.size > MOST) { set(key, { state: "bad", note: "Bigger than 25 MB" }); continue; }
      try { const r = await sendFile<{ id: string }>("/items/upload", f); set(key, { state: "done", id: r?.id }); }
      catch (e) { set(key, { state: "bad", note: sorry(e, "helmme can’t read this file") }); }
    }
  }
  return (
    <div className="stack slim">
      <div className="head"><div><h1>Save something</h1><p>Leave it as it is. There’s nothing to name, tag or sort.</p></div></div>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="what">A link or a note</label>
          <textarea ref={box} className="box" id="what" value={text} maxLength={7000} onChange={(e) => { setText(e.target.value); if (note) setNote(null); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(e); }} placeholder="Paste a link, or write what you don’t want to forget" /></div>
        <div className="row"><button className="btn" disabled={busy}>{busy ? "Saving" : "Save"}</button>
          <span role="status">{note && !note.bad && <span className="row"><b>{note.say}</b>{note.id && <Link className="text" href={`/item/${note.id}`}>See it</Link>}</span>}</span></div>
        <div role="alert">{note?.bad && <p className="say bad">{note.say}</p>}</div>
      </form>
      <section className="stack" aria-label="Files">
        <div className={`drop${over ? " on" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
          <Icon of={Upload01Icon} size={34} /><h2>Photos and files</h2><p className="soft">Drop them here. PDFs, pictures, Word files and plain text, up to 25 MB each.</p>
          <button type="button" className="btn quiet" onClick={() => pick.current?.click()}>Choose files</button>
          <input ref={pick} type="file" multiple accept={OK} hidden onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </div>
        <ul className="files" aria-live="polite">{lines.map((l) => <li key={l.key} className={l.state === "bad" ? "bad" : undefined}><span>{l.name}</span><span>{l.state === "busy" ? "Saving" : l.state === "bad" ? l.note : l.id ? <Link href={`/item/${l.id}`}>Saved</Link> : "Saved"}</span></li>)}</ul>
      </section>
      <p className="soft">Already have things saved in your browser or on X? <Link href="/connections">Bring them here</Link>.</p>
    </div>
  );
}
