"use client";
import { useEffect, useState } from "react";
import { Failed } from "./api";

// Saving works without internet. Every save is kept on this device first, then sent.
// It has its own ticket (client_id), so sending it twice still makes one save, and it
// remembers whose it is, so it never lands in the account of the next person to sign in.

export type Held = { id: string; owner: string; at: string; title: string; item?: Record<string, unknown>; file?: File; problem?: string };
const WHO = "helmme-who", CHANGED = "helmme-waiting", SENT = "helmme-sent";

/** Whose saves these are: an account's id, "local" for a copy without an account, or "" when signed out. */
export const owner = () => { try { return localStorage.getItem(WHO) ?? ""; } catch { return ""; } };
export const setOwner = (id: string) => { try { if (owner() !== id) { localStorage.setItem(WHO, id); changed(); } } catch { /* a private window */ } };
const changed = () => dispatchEvent(new Event(CHANGED));

let opened: Promise<IDBDatabase> | undefined;
const box = () => (opened ??= new Promise<IDBDatabase>((yes, no) => {
  const r = indexedDB.open("helmme", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("waiting", { keyPath: "id" });
  r.onsuccess = () => yes(r.result);
  r.onerror = () => no(r.error);
}).catch((e) => { opened = undefined; throw e; }));
async function inBox<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const t = (await box()).transaction("waiting", mode), r = run(t.objectStore("waiting"));
  return new Promise<T>((yes, no) => { t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error ?? r.error); });
}
const put = (h: Held) => inBox("readwrite", (s) => s.put(h));
export const drop = async (id: string) => { await inBox("readwrite", (s) => s.delete(id)); changed(); };
export const waiting = async (who = owner()) => (who ? (await inBox<Held[]>("readonly", (s) => s.getAll())).filter((h) => h.owner === who).sort((a, b) => a.at.localeCompare(b.at)) : []);
export const forget = async (who = owner()) => { for (const h of await waiting(who).catch(() => [])) await drop(h.id); };

/** One tab sends at a time. */
const alone = <T,>(run: () => Promise<T>): Promise<T> => (navigator.locks ? (navigator.locks.request("helmme-send", run) as Promise<T>) : run());
/** The server said no to this save itself, so sending it again won't help. */
const refused = (e: unknown) => { const s = (e as Failed).status; return s >= 400 && s < 500 && ![401, 403, 408, 409, 429].includes(s); };

async function post(h: Held) {
  let r: Response, got: { id?: unknown };
  const headers: Record<string, string> = { "x-helmme-owner": h.owner };
  let body: BodyInit;
  if (h.file) {
    const form = new FormData();
    form.append("client_id", h.id);
    form.append("captured_at", h.at);
    form.append("file", h.file, h.title);
    body = form;
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ ...h.item, client_id: h.id, captured_at: h.at });
  }
  try { r = await fetch(`/api/v1/items${h.file ? "/upload" : ""}`, { method: "POST", headers, body, signal: AbortSignal.timeout(h.file ? 180_000 : 12_000) }); } catch { throw new Failed(0, "offline"); }
  if (!r.ok) throw new Failed(r.status, (await r.text().catch(() => "")).trim());
  // Hotel and airport Wi-Fi answers everything with its own sign-in page. That isn't a save.
  try { got = await r.json(); } catch { throw new Failed(0, "offline"); }
  if (typeof got?.id !== "string") throw new Failed(0, "offline");
  return got.id;
}

/** Keeps it here, then tries to send it. `kept` runs as soon as it is safe on this device. */
export async function keep(what: Pick<Held, "title" | "item" | "file">, kept?: () => void): Promise<{ id?: string; status?: number }> {
  const h: Held = { ...what, id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, at: new Date().toISOString(), owner: owner() };
  if (!h.owner) throw new Failed(401, "sign in first");
  const safe = await put(h).then(() => true, () => false);
  if (safe) kept?.();
  try {
    const id = await alone(() => post(h));
    if (safe) await drop(h.id).catch(() => {});
    return { id };
  } catch (e) {
    if (safe && refused(e)) await drop(h.id).catch(() => {});
    if (!safe || refused(e)) throw e;
    changed();
    return { status: (e as Failed).status };
  }
}

/** Sends everything that is waiting. Stops at the first sign that there is still no way through. */
export const sendWaiting = () => alone(async () => {
  let sent = 0;
  for (const h of await waiting().catch(() => [])) {
    if (h.problem || h.owner !== owner()) continue;
    try { await post(h); await drop(h.id); sent++; } catch (e) {
      if (!refused(e)) break;
      await put({ ...h, problem: h.file ? "helmme can’t read this file." : "helmme couldn’t take this one. It may be too long." });
      changed();
    }
  }
  if (sent) dispatchEvent(new CustomEvent(SENT, { detail: sent }));
  return sent;
});

export function useWaiting() {
  const [list, setList] = useState<Held[]>([]);
  useEffect(() => {
    let on = true;
    const look = () => { waiting().then((l) => on && setList(l), () => {}); };
    look();
    addEventListener(CHANGED, look);
    addEventListener("focus", look);
    return () => { on = false; removeEventListener(CHANGED, look); removeEventListener("focus", look); };
  }, []);
  return list;
}
/** false when the browser knows there is no internet. */
export function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const look = () => setOn(navigator.onLine);
    look();
    addEventListener("online", look);
    addEventListener("offline", look);
    return () => { removeEventListener("online", look); removeEventListener("offline", look); };
  }, []);
  return on;
}
