// Plain words for dates, kinds of saves and errors. One place, so pages never disagree.
import type { Failed } from "./api";

export type Kept = { id: string; title: string | null; source_type: string; domain: string | null; captured_at?: string; raw_ref?: string; excerpt?: string; why?: string };

export const KINDS: Record<string, { one: string; many: string }> = {
  url: { one: "Link", many: "Links" }, bookmark: { one: "Bookmark", many: "Bookmarks" }, x: { one: "Post on X", many: "Posts on X" },
  text: { one: "Note", many: "Notes" }, note: { one: "Note", many: "Notes" }, pdf: { one: "PDF", many: "PDFs" }, image: { one: "Photo", many: "Photos" }, file: { one: "File", many: "Files" },
};
export const kind = (t: string) => KINDS[t]?.one ?? "Save";

/** The day somebody saved it: "Today", "12 March", "12 March 2025". */
export function day(iso: string | undefined, now = new Date()) {
  // Postgres writes "2026-03-12 09:00:00+00". Safari wants a T and a full offset.
  const d = new Date((iso ?? "").replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));
  if (Number.isNaN(d.getTime())) return "";
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), days = Math.round((start(now) - start(d)) / 864e5);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
}
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
/** What a save says after its own first line, so the title isn't read twice. */
export function afterTitle(text: string, title: string) {
  const t = text.trim();
  return title && t.startsWith(title.trim()) ? t.slice(title.trim().length).trim() : t;
}
export const http = (s?: string) => /^https?:\/\//i.test(s ?? "");

export function sorry(e: unknown, what: string) {
  const s = (e as Failed)?.status;
  if (s === 0) return "You’re offline. Try again when you’re back.";
  if (s === 502 || s === 503) return "helmme’s server isn’t answering. Try again in a minute.";
  return what;
}
