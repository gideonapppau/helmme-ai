"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { send, useLoad } from "@/lib/api";
import { sorry } from "@/lib/words";
import { Sorry } from "./save";

type Prefs = { resurface_mode: string; ai_enrichment: boolean };
const LOOKS = [["light", "Light"], ["dark", "Dark"], ["", "Same as my device"]] as const, OLD = [["quiet", "One"], ["balanced", "Three"], ["proactive", "Five"]] as const;

export function Settings({ email, accounts }: { email?: string; accounts: boolean }) {
  const { data, failed, again } = useLoad<Prefs>("/settings"), [mine, setMine] = useState<Prefs | null>(null), [bad, setBad] = useState(""), [look, setLook] = useState<string | null>(null);
  const now = mine ?? data;
  useEffect(() => { try { setLook(localStorage.getItem("helmme-theme") ?? ""); } catch { setLook(""); } }, []);
  function paint(to: string) {
    setLook(to);
    try { if (to) localStorage.setItem("helmme-theme", to); else localStorage.removeItem("helmme-theme"); } catch { /* it still changes for this visit */ }
    document.documentElement.classList.toggle("dark", to ? to === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  }
  async function change(to: Partial<Prefs>) {
    const was = now!;
    setBad("");
    setMine({ ...was, ...to });
    try { setMine(await send<Prefs>("/settings", to)); } catch (e) { setMine(was); setBad(sorry(e, "That change didn’t save.")); }
  }
  return (
    <div className="stack slim">
      <div className="head"><h1>Settings</h1></div>
      {failed && <Sorry again={again}>{sorry(failed, "Your settings didn’t load.")}</Sorry>}
      <div role="alert">{bad && <p className="say bad">{bad}</p>}</div>
      <ul className="rows">
        <li><div><h3>Account</h3><p>{email ?? (accounts ? "You’re using helmme without one." : "This copy works on this computer, without an account.")}</p></div>{email ? <Link className="btn quiet" href="/account">Open</Link> : accounts && <Link className="btn" href="/sign-in">Sign in</Link>}</li>
        <li><div><h3>Connections</h3><p>X, browser bookmarks and more.</p></div><Link className="btn quiet" href="/connections">Open</Link></li>
        <li><div><h3>Clean up</h3><p>Things you’ve saved more than once.</p></div><Link className="btn quiet" href="/tidy">Open</Link></li>
        <li><div><h3>This week</h3><p>What you’ve been saving lately.</p></div><Link className="btn quiet" href="/week">Open</Link></li>
        <li><div><h3>What helmme does</h3><p>All of it, and what’s still to come.</p></div><Link className="btn quiet" href="/about">Open</Link></li>
      </ul>
      <ul className="rows">
        <li><div><h3 id="look">Colours</h3></div><div className="pick" role="group" aria-labelledby="look">{LOOKS.map(([v, name]) => <button key={v} type="button" aria-pressed={look === v} onClick={() => paint(v)}>{name}</button>)}</div></li>
        <li><div><h3 id="old">Old saves on the search page</h3><p>They only show when they fit something you saved lately. This is the most you’ll see at once.</p></div><div className="pick" role="group" aria-labelledby="old">{OLD.map(([v, name]) => <button key={v} type="button" disabled={!now} aria-pressed={now?.resurface_mode === v} onClick={() => change({ resurface_mode: v })}>{name}</button>)}</div></li>
        <li><div><h3 id="topics">Work out topics and names</h3><p>helmme guesses what each new save is about. You can take a wrong guess off any save.</p></div><button type="button" className="swap" role="switch" aria-labelledby="topics" disabled={!now} aria-checked={now?.ai_enrichment ?? false} onClick={() => change({ ai_enrichment: !now!.ai_enrichment })} /></li>
      </ul>
      <section className="stack"><h2>Take your saves with you</h2><p className="soft">One file with your saves, up to the latest 5,000, and the searches and projects you’ve kept. Photos and PDFs aren’t inside it, only their words.</p><div className="row"><a className="btn quiet" href="/api/v1/export?format=markdown" download="helmme.md">Download to read</a><a className="btn quiet" href="/api/v1/export?format=json" download="helmme.json">Download as JSON</a></div></section>
      <section className="stack"><h2>Keys</h2><ul className="rows">{[["Search", "/ or Ctrl K"], ["Save something", "Ctrl Shift S"], ["Move through results", "Up and down"]].map(([what, key]) => <li key={what}><span>{what}</span><b>{key}</b></li>)}</ul></section>
    </div>
  );
}
