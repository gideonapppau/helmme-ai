"use client";
import { useEffect, useState } from "react";
import { safeNext } from "@/lib/auth-client";
import { owner, sendWaiting, useOnline } from "@/lib/waiting";
import { Logo } from "./logo";
import { Saver, StillHere } from "./saver";

export function Offline() {
  const online = useOnline(), [back, setBack] = useState("/"), [who, setWho] = useState<string | null>(null);
  useEffect(() => { setBack(safeNext(new URLSearchParams(location.search).get("from"))); setWho(owner()); }, []);
  useEffect(() => { if (online) sendWaiting().catch(() => {}); }, [online]);
  // A plain link, so the browser asks the network again and doesn't use what it remembers.
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="alone"><Logo /><a className="btn quiet" href={back}>{online ? "Open helmme" : "Try again"}</a></header>
      <main className="main alone" id="main">
        <div className="stack slim">
          <div className="head"><div><h1>{online ? "You’re back online." : "No internet."}</h1><p>{who === "" ? "You’re signed out, so helmme can’t tell whose saves these would be. Sign in when the internet is back." : "Save it anyway. It stays on this device, and goes into helmme by itself when you’re back."}</p></div></div>
          {who && <><Saver /><StillHere /></>}
        </div>
      </main>
    </>
  );
}
