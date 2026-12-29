"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient, safeNext } from "@/lib/auth-client";

type Err = { code?: string; status?: number; message?: string } | null | undefined;
function reason(e: Err) {
  if (e?.status === 429) return "Too many tries. Wait a minute, then try again.";
  if (e?.code === "INVALID_EMAIL_OR_PASSWORD") return "That email and password don’t match.";
  if (e?.code?.startsWith("USER_ALREADY_EXISTS")) return "There’s already an account with that email. Sign in instead.";
  if (e?.code === "PASSWORD_TOO_SHORT") return "Use at least 8 characters.";
  if (e?.code === "INVALID_PASSWORD") return "That isn’t your current password.";
  if (e?.code === "SESSION_NOT_FRESH" || e?.code === "SESSION_EXPIRED") return "It’s been a while since you signed in. Sign out, sign in again, then try once more.";
  if (e?.code === "INVALID_TOKEN") return "That link has run out. Ask for a new one.";
  if (e?.code === "INVALID_EMAIL" || e?.code === "VALIDATION_ERROR") return "Check the email address.";
  return "That didn’t work. Try again in a minute.";
}
export { reason as whyNot };

export function Password({ name = "password", label = "Password", fresh = false, hint }: { name?: string; label?: string; fresh?: boolean; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="withbtn">
        <input className="box" id={name} name={name} type={show ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} required minLength={fresh ? 8 : undefined} maxLength={128} aria-describedby={hint ? `${name}-hint` : undefined} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide the password" : "Show the password"}>{show ? "Hide" : "Show"}</button>
      </div>
      {hint && <p className="hint" id={`${name}-hint`}>{hint}</p>}
    </div>
  );
}

const Google = () => <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.500c0-1.600-.1-3.100-.4-4.500H24v8.500h11.800c-.5 2.700-2.100 5.100-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100z" /><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.400l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.600-3.900-12.300-9.100H4.300v5.700C7.900 41 15.400 46 24 46z" /><path fill="#FBBC05" d="M11.700 28.100c-.4-1.300-.7-2.700-.7-4.100s.2-2.800.7-4.100v-5.700H4.300C2.800 17.100 2 20.500 2 24s.8 6.900 2.300 9.800l7.400-5.700z" /><path fill="#EA4335" d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300C34.900 4.200 29.900 2 24 2 15.400 2 7.900 7 4.300 14.200l7.400 5.700c1.700-5.200 6.600-9.100 12.300-9.100z" /></svg>;

export function Sign({ up = false, google, reset, on }: { up?: boolean; google: boolean; reset: boolean; on: boolean }) {
  const router = useRouter(), next = useSearchParams().get("next");
  const [busy, setBusy] = useState(false), [bad, setBad] = useState("");
  const other = `${up ? "/sign-in" : "/sign-up"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  if (!on) return <div className="stack"><p className="say">Accounts aren’t switched on for this copy of helmme. You can use it without one.</p><Link className="btn" href="/">Open helmme</Link></div>;

  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), email = String(f.get("email")).trim(), password = String(f.get("password"));
    setBusy(true);
    setBad("");
    const { error } = await (up ? authClient.signUp.email({ email, password, name: String(f.get("name")).trim() }) : authClient.signIn.email({ email, password })).catch(() => ({ error: {} as Err }));
    if (error) { setBad(reason(error)); setBusy(false); return; }
    router.replace(up ? "/welcome" : safeNext(next));
    router.refresh();
  }
  return (
    <>
      <form onSubmit={go}>
        {google && <><button type="button" className="btn quiet wide" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: safeNext(next), newUserCallbackURL: "/welcome", errorCallbackURL: "/sign-in" })}><Google />Continue with Google</button><p className="or">or</p></>}
        {up && <div className="field"><label htmlFor="name">Your name</label><input className="box" id="name" name="name" autoComplete="name" required maxLength={80} /></div>}
        <div className="field"><label htmlFor="email">Email</label><input className="box" id="email" name="email" type="email" autoComplete="email" required maxLength={200} /></div>
        <Password fresh={up} hint={up ? "At least 8 characters." : undefined} />
        <div role="alert">{bad && <p className="say bad">{bad}</p>}</div>
        <button className="btn wide" disabled={busy}>{busy ? "One moment" : up ? "Make my account" : "Sign in"}</button>
      </form>
      <div className="row" style={{ marginTop: 14, justifyContent: "space-between" }}>
        <Link className="text" href={other}>{up ? "I have an account" : "Make an account"}</Link>
        {!up && reset && <Link className="text" href="/forgot">Forgot password</Link>}
      </div>
    </>
  );
}

export function Forgot() {
  const [sent, setSent] = useState(""), [busy, setBusy] = useState(false), [bad, setBad] = useState("");
  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setBusy(true);
    setBad("");
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset" }).catch(() => ({ error: {} as Err }));
    setBusy(false);
    if (error) setBad(reason(error)); else setSent(email);
  }
  if (sent) return <div className="stack"><p className="say good" role="status">If {sent} has an account, a link is on its way. It works for one hour.</p><Link className="text" href="/sign-in">Back to sign in</Link></div>;
  return (
    <form onSubmit={go}>
      <div className="field"><label htmlFor="email">Email</label><input className="box" id="email" name="email" type="email" autoComplete="email" required maxLength={200} /></div>
      <div role="alert">{bad && <p className="say bad">{bad}</p>}</div>
      <button className="btn wide" disabled={busy}>{busy ? "One moment" : "Send me a link"}</button>
      <Link className="text" href="/sign-in">Back to sign in</Link>
    </form>
  );
}

export function Reset() {
  const token = useSearchParams().get("token"), router = useRouter();
  const [busy, setBusy] = useState(false), [bad, setBad] = useState("");
  if (!token) return <div className="stack"><p className="say bad">That link has run out, or part of it is missing.</p><Link className="btn" href="/forgot">Get a new link</Link></div>;
  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    setBad("");
    const { error } = await authClient.resetPassword({ newPassword, token: token! }).catch(() => ({ error: {} as Err }));
    if (error) { setBad(reason(error)); setBusy(false); } else router.replace("/sign-in");
  }
  return (
    <form onSubmit={go}>
      <Password fresh label="New password" hint="At least 8 characters. You’ll be signed out everywhere else." />
      <div role="alert">{bad && <p className="say bad">{bad}</p>}</div>
      <button className="btn wide" disabled={busy}>{busy ? "One moment" : "Save the new password"}</button>
    </form>
  );
}
