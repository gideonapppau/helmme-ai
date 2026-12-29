"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { day } from "@/lib/words";
import { forget, setOwner, useWaiting } from "@/lib/waiting";
import { Bring } from "./bring";
import { Sorry } from "./save";
import { Password, whyNot } from "./sign";

type Session = { id: string; token: string; userAgent?: string | null; createdAt: Date | string };
type Way = { id: string; accountId: string; providerId: string };
/** "Chrome on Windows", from what the browser says about itself. */
function device(ua = "") {
  const app = /Edg/.test(ua) ? "Edge" : /OPR|Opera/.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "A browser";
  const on = /iPhone/.test(ua) ? "an iPhone" : /iPad/.test(ua) ? "an iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "a Mac" : /Linux/.test(ua) ? "Linux" : "";
  return on ? `${app} on ${on}` : app;
}
export function Account({ name, email, google }: { name: string; email: string; google: boolean }) {
  const router = useRouter(), here = authClient.useSession().data?.session.token;
  const held = useWaiting().length;
  const [ways, setWays] = useState<Way[] | null>(null), [sessions, setSessions] = useState<Session[] | null>(null);
  const [note, setNote] = useState<{ bad?: boolean; say: string } | null>(null), [open, setOpen] = useState<"" | "name" | "password" | "delete">(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [w, s] = await Promise.all([authClient.listAccounts(), authClient.listSessions()]).catch(() => [{ data: null }, { data: null }]);
    setWays((w.data as Way[] | null) ?? []);
    setSessions((s.data as Session[] | null) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const password = ways?.some((w) => w.providerId === "credential"), linked = ways?.find((w) => w.providerId === "google");

  async function act(run: () => Promise<{ error?: unknown }>, done: string) {
    setBusy(true);
    setNote(null);
    const { error } = await run().catch(() => ({ error: {} }));
    setBusy(false);
    if (error) { setNote({ bad: true, say: whyNot(error as { code?: string }) }); return false; }
    setNote(done ? { say: done } : null);
    setOpen("");
    await load();
    return true;
  }
  const form = (run: (f: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); run(new FormData(e.currentTarget)); };
  const close = <button type="button" className="btn quiet" onClick={() => setOpen("")}>Never mind</button>;

  return (
    <div className="stack slim">
      <div className="head"><h1>Your account</h1><button type="button" className="btn quiet" onClick={async () => { const { error } = await authClient.signOut().catch(() => ({ error: {} })); if (error) { setNote({ bad: true, say: "You’re still signed in. Try again when you’re online." }); return; } setOwner(""); router.replace("/sign-in"); router.refresh(); }}>Sign out</button></div>
      <div role="status">{note && (note.bad ? <Sorry>{note.say}</Sorry> : <p className="say good">{note.say}</p>)}</div>
      {held > 0 && <p className="say">{held === 1 ? "1 save is" : `${held} saves are`} only on this device. If you sign out now, {held === 1 ? "it stays" : "they stay"} here and {held === 1 ? "goes" : "go"} in when you next sign in on this device.</p>}
      <Bring />
      <ul className="rows">
        <li>{open === "name"
          ? <form className="stack" onSubmit={form((f) => act(() => authClient.updateUser({ name: String(f.get("name")).trim() }), "Your name is changed.").then((ok) => ok && router.refresh()))}><div className="field"><label htmlFor="name">Your name</label><input className="box" id="name" name="name" defaultValue={name} required maxLength={80} autoComplete="name" autoFocus /></div><div className="row"><button className="btn" disabled={busy}>Save</button>{close}</div></form>
          : <><div><h3>Name</h3><p>{name}</p></div><button type="button" className="btn quiet" onClick={() => setOpen("name")}>Change<span className="hush"> your name</span></button></>}</li>
        <li><div><h3>Email</h3><p>{email}</p></div></li>
        {password && <li>{open === "password"
          ? <form className="stack" onSubmit={form((f) => act(() => authClient.changePassword({ currentPassword: String(f.get("old")), newPassword: String(f.get("new")), revokeOtherSessions: true }), "Your password is changed, and you’re signed out everywhere else."))}><Password name="old" label="Current password" /><Password name="new" label="New password" fresh hint="At least 8 characters. You’ll be signed out everywhere else." /><div className="row"><button className="btn" disabled={busy}>Save</button>{close}</div></form>
          : <><div><h3>Password</h3><p>Choose a new one any time.</p></div><button type="button" className="btn quiet" onClick={() => setOpen("password")}>Change<span className="hush"> your password</span></button></>}</li>}
        {(google || linked) && <li><div><h3>Google</h3><p>{linked ? "You can sign in with Google." : "Link it to sign in without a password."}</p></div>
          {linked ? password && <button type="button" className="text" disabled={busy} onClick={() => act(() => authClient.unlinkAccount({ accountId: linked.id }), "Google is unlinked.")}>Unlink</button>
            : <button type="button" className="btn quiet" disabled={busy} onClick={() => act(() => authClient.linkSocial({ provider: "google", callbackURL: "/account" }), "")}>Link Google</button>}</li>}
      </ul>
      <section className="stack">
        <div className="head"><h2>Where you’re signed in</h2>{(sessions?.length ?? 0) > 1 && <button type="button" className="text" disabled={busy} onClick={() => act(() => authClient.revokeOtherSessions(), "You’re signed out everywhere else.")}>Sign out everywhere else</button>}</div>
        {sessions && sessions.length > 0 && <ul className="rows">{[...sessions].sort((a, b) => Number(b.token === here) - Number(a.token === here)).map((s) => <li key={s.id}><div><h3>{device(s.userAgent ?? "")}</h3><p>{s.token === here ? "This one" : `Since ${day(new Date(s.createdAt).toISOString()).replace(/^[TY]/, (l) => l.toLowerCase())}`}</p></div>{s.token !== here && <button type="button" className="text" disabled={busy} onClick={() => act(() => authClient.revokeSession({ token: s.token }), "Signed out there.")}>Sign out</button>}</li>)}</ul>}
      </section>
      <section className="stack">
        <h2>Delete your account</h2><p className="soft">This deletes everything you’ve saved, straight away. It can’t be undone. You can <a href="/api/v1/export?format=markdown" download="helmme.md">download your saves</a> first.</p>
        {open === "delete" ? <form className="stack panel" onSubmit={form((f) => act(() => authClient.deleteUser(password ? { password: String(f.get("password")) } : {}), "").then((ok) => { if (ok) { forget().then(() => setOwner("")); router.replace("/sign-in"); router.refresh(); } }))}>{password ? <Password label="Your password" /> : <p>If you signed in more than a day ago, sign out and in again first.</p>}<div className="row"><button className="btn bad" disabled={busy}>Delete everything</button>{close}</div></form>
          : <div><button type="button" className="text bad" onClick={() => setOpen("delete")}>Delete my account</button></div>}
      </section>
    </div>
  );
}
