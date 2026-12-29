"use client";
import { useState } from "react";
import { send, useLoad } from "@/lib/api";
import { count, sorry } from "@/lib/words";

/** Saves made on this computer before there was an account. Shows nothing when there are none. */
export function Bring() {
  const { data, again } = useLoad<{ count: number }>("/account/local"), [busy, setBusy] = useState(false), [say, setSay] = useState<{ bad?: boolean; say: string } | null>(null);
  if (say && !say.bad) return <p className="say good" role="status">{say.say}</p>;
  if (!data?.count) return null;
  return (
    <section className="panel stack">
      <div><h2>Bring in what’s on this computer</h2><p className="soft" style={{ marginTop: 8 }}>There {data.count === 1 ? "is" : "are"} {count(data.count, "save")} here from before you had an account. Move {data.count === 1 ? "it" : "them"} into yours?</p></div>
      {say && <p className="say bad" role="alert">{say.say}</p>}
      <div><button type="button" className="btn" disabled={busy} onClick={async () => {
        setBusy(true);
        try { const r = await send<{ moved: number }>("/account/bring"); setSay({ say: `${count(r.moved, "save")} moved into your account.` }); await again(); } catch (e) { setSay({ bad: true, say: sorry(e, "That didn’t work. Your saves are where they were.") }); }
        setBusy(false);
      }}>{busy ? "Moving them" : "Move them in"}</button></div>
    </section>
  );
}
