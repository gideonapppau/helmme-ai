"use client";
import { useCallback, useEffect, useState } from "react";

export class Failed extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/v1${path}`, init);
  } catch {
    throw new Failed(0, "offline");
  }
  if (r.status === 401) {
    location.assign(`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`);
    throw new Failed(401, "sign in first");
  }
  if (!r.ok) throw new Failed(r.status, (await r.text()).trim());
  return (r.status === 204 ? undefined : await r.json()) as T;
}
export const send = <T = unknown>(path: string, body?: unknown, method = "POST") =>
  api<T>(path, { method, ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
export function sendFile<T = unknown>(path: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return api<T>(path, { method: "POST", body: form });
}
export const fileUrl = (id: string) => `/api/v1/items/${id}/file`;

/** Loads something when a page opens. `again` loads it once more without blanking the page. */
export function useLoad<T>(path: string | null) {
  const [got, setGot] = useState<{ path: string; data?: T; failed?: Failed } | null>(null);
  const load = useCallback(async (alive: () => boolean = () => true) => {
    if (!path) return;
    try {
      const data = await api<T>(path);
      if (alive()) setGot({ path, data });
    } catch (e) {
      if (alive()) setGot({ path, failed: e as Failed });
    }
  }, [path]);
  useEffect(() => {
    let on = true;
    load(() => on);
    // Saves that were waiting on this device just went in, so look again.
    const more = () => { load(() => on); };
    addEventListener("helmme-sent", more);
    return () => { on = false; removeEventListener("helmme-sent", more); };
  }, [load]);
  const now = got?.path === path ? got : null;
  return { data: now?.data, failed: now?.failed, loading: !!path && !now, again: () => load() };
}
