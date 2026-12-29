"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Bookmark01Icon, Calendar03Icon, HistoryIcon, Layers01Icon, Link01Icon, PlusSignIcon, Search01Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { Status } from "./saver";
import { setOwner } from "@/lib/waiting";

const MAIN = [["/", "Search", Search01Icon], ["/recent", "Recent", HistoryIcon], ["/archive", "Archive", Bookmark01Icon]] as const;
const MORE = [["/week", "This week", Calendar03Icon], ["/tidy", "Clean up", Layers01Icon], ["/connections", "Connections", Link01Icon], ["/settings", "Settings", Settings02Icon]] as const;

export function Frame({ who, accounts, children }: { who: { id: string; name: string; email: string } | null; accounts: boolean; children: React.ReactNode }) {
  const at = usePathname(), router = useRouter();
  const here = (to: string) => (to === "/" ? at === "/" : at.startsWith(to)) || (to === "/settings" && at === "/account") ? ("page" as const) : undefined;
  const face = who && <i className="face" aria-hidden="true">{(who.name || who.email).trim()[0]?.toUpperCase()}</i>;

  // Saves made without internet need to know whose they are. The worker is what opens helmme without internet.
  const owner = who?.id ?? "local";
  useEffect(() => { setOwner(owner); }, [owner]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage("check")).catch(() => {});
  }, []);

  // Ctrl or Cmd with K, or a plain /, goes to the search. Ctrl or Cmd with Shift and S opens the save page.
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      const typing = /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName);
      if (mod && e.shiftKey && k === "s") { e.preventDefault(); router.push("/save"); }
      else if ((mod && k === "k") || (k === "/" && !typing && !mod && !e.altKey)) {
        e.preventDefault();
        const box = document.querySelector<HTMLInputElement>("#find");
        if (box) { box.focus(); box.select(); } else router.push("/");
      }
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [router]);

  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="bar">
        <Logo />
        {who ? <Link href="/account" aria-label="Your account">{face}</Link> : accounts && <Link className="text" href="/sign-in">Sign in</Link>}
      </header>
      <div className="frame">
        <aside className="side">
          <Logo />
          <nav aria-label="Main">{MAIN.map(([to, name, icon]) => <Link key={to} href={to} aria-current={here(to)}><Icon of={icon} />{name}</Link>)}</nav>
          <Link className="btn" href="/save"><Icon of={PlusSignIcon} size={20} />Save something</Link>
          <div className="end">
            <nav aria-label="More">{MORE.map(([to, name, icon]) => <Link key={to} href={to} aria-current={here(to)}><Icon of={icon} />{name}</Link>)}</nav>
            {who ? <Link className="me" href="/account">{face}<span><b>{who.name}</b><small>{who.email}</small></span></Link>
              : accounts && <Link className="me" href="/sign-in"><span><b>Sign in</b><small>Or make an account</small></span></Link>}
          </div>
        </aside>
        <main className="main" id="main"><Status who={owner} />{children}</main>
      </div>
      <nav className="tabs" aria-label="Main">
        {MAIN.slice(0, 2).map(([to, name, icon]) => <Link key={to} href={to} aria-current={here(to)}><Icon of={icon} size={24} />{name}</Link>)}
        <Link className="add" href="/save" aria-current={here("/save")}><Icon of={PlusSignIcon} size={22} />Save</Link>
        <Link href="/archive" aria-current={here("/archive")}><Icon of={Bookmark01Icon} size={24} />Archive</Link>
        <Link href="/settings" aria-current={here("/settings")}><Icon of={Settings02Icon} size={24} />More</Link>
      </nav>
    </>
  );
}
