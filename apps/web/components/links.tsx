"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrowserIcon, PuzzleIcon, Zip01Icon } from "@hugeicons/core-free-icons";
import { api, send, sendFile, useLoad, type Failed } from "@/lib/api";
import { XLogoGlyph } from "@/lib/ui";
import { count, sorry } from "@/lib/words";
import { Icon } from "./icon";

type Source = { id: string; kind: string; status: string; external_ref: string; total: number; imported: number; backfill: string; backfill_note: string };
type Note = { bad?: boolean; say: string } | null;
type Brought = { imported: number; duplicates: number; skipped: number };
const told = (r: Brought): Note => ({ say: [r.imported ? `Brought in ${count(r.imported, "new save")}.` : "Nothing new in there.", r.duplicates && `You already had ${r.duplicates}.`, r.skipped && `${r.skipped} couldn’t be read.`].filter(Boolean).join(" ") });

/** Picks a file, sends it, and says what happened. */
function Pick({ path, accept, children, wrong, done }: { path: string; accept: string; children: string; wrong: string; done: () => void }) {
  const input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [note, setNote] = useState<Note>(null);
  async function take(f?: File) {
    if (!f) return;
    setBusy(true);
    setNote(null);
    try { setNote(told(await sendFile<Brought>(path, f))); done(); } catch (e) { setNote({ bad: true, say: sorry(e, wrong) }); }
    setBusy(false);
  }
  return (
    <div>
      <button type="button" className="btn quiet" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Bringing them in" : children}</button>
      <input ref={input} type="file" accept={accept} hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
      <div role="status">{note && <p className={`say${note.bad ? " bad" : ""}`}>{note.say}</p>}</div>
    </div>
  );
}

export function Links() {
  const { data, failed, again } = useLoad<{ sources: Source[] }>("/sources"), back = useSearchParams().get("x");
  const x = data?.sources.find((s) => s.kind === "x"), on = x?.status === "connected", running = x?.backfill === "running";
  const [note, setNote] = useState<Note>(back === "connected" ? { say: "X is connected. You can bring in your bookmarks now." } : back === "failed" ? { bad: true, say: "X didn’t connect. Try again, or use the file X gives you." } : null);
  const [busy, setBusy] = useState(false), [leaving, setLeaving] = useState(false);
  useEffect(() => { if (!running) return; const t = setInterval(again, 3000); return () => clearInterval(t); }, [running, again]);

  async function connect() {
    setBusy(true);
    setNote(null);
    try {
      const { authorize_url } = await api<{ authorize_url: string }>("/sources/x/oauth/start");
      if (new URL(authorize_url).origin !== "https://x.com") throw new Error();
      location.assign(authorize_url);
    } catch (e) {
      setNote({ bad: true, say: (e as Failed).message?.includes("x_not_configured") ? "Connecting to X isn’t set up on this copy yet. The file from X works without it." : sorry(e, "X didn’t connect. Try again.") });
      setBusy(false);
    }
  }
  async function bring() {
    setBusy(true);
    setNote(null);
    try { await send("/sources/x/backfill"); await again(); setBusy(false); }
    // Saves from the file don't come with permission to read X, so ask for it now.
    catch (e) { if ((e as Failed).status === 409) await connect(); else { setNote({ bad: true, say: (e as Failed).message?.includes("x_not_configured") ? "Connecting to X isn’t set up on this copy yet. The file from X works without it." : sorry(e, "That didn’t work. Try again.") }); setBusy(false); } }
  }
  async function leave(mode: "keep" | "delete") {
    setBusy(true);
    try { await send(`/sources/${x!.id}/disconnect`, { mode }); setLeaving(false); setNote({ say: mode === "keep" ? "Disconnected. Your saves from X are still here." : "Disconnected, and the saves from X are gone." }); await again(); } catch (e) { setNote({ bad: true, say: sorry(e, "That didn’t work. Try again.") }); }
    setBusy(false);
  }
  return (
    <div className="links">
      <section className="link">
        <div className="top"><span className="mark x"><Icon of={XLogoGlyph} size={26} /></span>{on && <span className="on">Connected</span>}</div>
        <div><h2>Bookmarks on X</h2><p>{on && x.imported ? `${count(x.imported, "post")} brought in so far.` : "Sign in on X itself. helmme never sees your password."}</p>
          <div role="status">{running && <p className="say">Bringing them in. {x!.backfill_note !== "starting" && `${x!.backfill_note}.`} You can leave this page.</p>}{x?.backfill === "error" && !running && !note && <p className="say bad">X stopped before the end. Try again later.</p>}{note && <p className={`say${note.bad ? " bad" : ""}`}>{note.say}</p>}{failed && <p className="say bad">{sorry(failed, "Couldn’t check what’s connected.")}</p>}</div></div>
        {leaving ? <div className="stack"><h3>What about the saves from X?</h3><div className="row"><button type="button" className="btn" disabled={busy} onClick={() => leave("keep")}>Keep them</button><button type="button" className="btn bad" disabled={busy} onClick={() => leave("delete")}>Delete them</button><button type="button" className="text" onClick={() => setLeaving(false)}>Stay connected</button></div></div>
          : <div className="row">{on ? <><button type="button" className="btn" disabled={busy || running} onClick={bring}>Get new bookmarks</button><button type="button" className="text" onClick={() => setLeaving(true)}>Disconnect</button></> : <button type="button" className="btn" disabled={busy} onClick={connect}>Connect X</button>}</div>}
      </section>
      <section className="link">
        <div className="top"><span className="mark zip"><Icon of={Zip01Icon} size={28} /></span></div>
        <div><h2>The file from X</h2><p>On X, open Settings, then Your account, then Download an archive of your data. X takes about a day to make it. Drop in the ZIP as it is. helmme only reads the bookmarks.</p></div>
        <Pick path="/sources/x/archive/import" accept=".zip" wrong="That isn’t the ZIP file from X, or it’s too big." done={again}>Choose the ZIP</Pick>
      </section>
      <section className="link">
        <div className="top"><span className="mark"><Icon of={BrowserIcon} size={28} /></span></div>
        <div><h2>Browser bookmarks</h2><p>In your browser’s bookmark manager, choose Export. You’ll get one file that ends in .html.</p></div>
        <Pick path="/imports" accept=".html,.htm" wrong="That isn’t a bookmarks file. It should end in .html." done={again}>Choose the file</Pick>
      </section>
      <section className="link">
        <div className="top"><span className="mark ext"><Icon of={PuzzleIcon} size={28} /></span></div>
        <div><h2>A Save button in your browser</h2><p>Save the page you’re on, with the words you’ve picked out and a note.</p></div>
        <p style={{ margin: 0 }}>It isn’t in the Chrome store yet.</p>
      </section>
    </div>
  );
}
