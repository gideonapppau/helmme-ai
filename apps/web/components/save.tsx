"use client";
import Link from "next/link";
import { useState } from "react";
import { File01Icon, Note01Icon, SourceCodeIcon } from "@hugeicons/core-free-icons";
import { fileUrl } from "@/lib/api";
import { displayTitle } from "@/lib/labels";
import { XLogoGlyph } from "@/lib/ui";
import { afterTitle, day, kind, type Kept } from "@/lib/words";
import { Icon } from "./icon";

/** The picture of a save: the photo itself, the first letter of the website, or what kind of thing it is. */
export function Pic({ of: s, size = 34, words }: { of: Kept; size?: number; words?: string }) {
  const [broken, setBroken] = useState(false);
  const letter = s.domain?.replace(/^www\./, "")[0]?.toUpperCase();
  const icon = s.source_type === "x" ? XLogoGlyph : s.source_type === "pdf" ? File01Icon : s.source_type === "file" ? SourceCodeIcon : Note01Icon;
  return (
    <span className={`pic ${s.source_type}`} aria-hidden="true">
      {s.source_type === "image" && !broken ? <img src={fileUrl(s.id)} alt="" loading="lazy" onError={() => setBroken(true)} />
        : (s.source_type === "url" || s.source_type === "bookmark") && letter ? <b>{letter}</b> : words ? <q>{words}</q> : <Icon of={icon} size={size} />}
    </span>
  );
}

/** The API marks matching words with <b>. Everything else is somebody's text, so it is only ever shown as text. */
export function Bit({ text }: { text: string }) {
  return <p className="bit">{text.split(/(<b>[^]*?<\/b>)/g).map((t, i) => (t.startsWith("<b>") ? <mark key={i}>{t.slice(3, -4)}</mark> : t))}</p>;
}

/** `tall` is for a wall of saves, where a note shows its own words. */
export function Save({ of: s, first = false, bit = false, tall = false }: { of: Kept; first?: boolean; bit?: boolean; tall?: boolean }) {
  const title = displayTitle(s), from = s.domain === title ? "" : s.domain?.replace(/^www\./, "");
  const words = tall && /^(text|note|x)$/.test(s.source_type) ? afterTitle(s.excerpt ?? "", s.title ?? "") || s.excerpt : undefined;
  return (
    <li className={`save${first ? " first" : ""}`}>
      <Pic of={s} words={words} />
      <div>
        <h3><Link href={`/item/${s.id}`}>{title}</Link></h3>
        {s.why ? <p className="why">{s.why}</p> : <p>{[from || kind(s.source_type), day(s.captured_at)].filter(Boolean).join(", ")}</p>}
        {bit && s.excerpt && <Bit text={s.excerpt} />}
      </div>
    </li>
  );
}
export const Waiting = ({ many = false, n = 3 }: { many?: boolean; n?: number }) => (
  <div className={`saves${many ? " many" : ""}`} role="status"><span className="hush">Loading</span>{Array.from({ length: n }, (_, i) => <div key={i} className="wait" style={{ height: many ? 236 : 118 }} />)}</div>
);
export const Sorry = ({ children, again }: { children: React.ReactNode; again?: () => void }) => (
  <div className="say bad row" role="alert"><span style={{ flex: 1 }}>{children}</span>{again && <button type="button" className="text" onClick={again}>Try again</button>}</div>
);
/** An empty page says what to do next. */
export const None = ({ title, children, pic = "hug", go }: { title: string; children: React.ReactNode; pic?: "hug" | "acorn"; go?: [string, string] }) => (
  <div className="none"><div><h2>{title}</h2><p>{children}</p>{go && <Link className="btn" href={go[0]}>{go[1]}</Link>}</div><img src={`/3d/${pic}.webp`} width={pic === "hug" ? 1100 : 260} height={pic === "hug" ? 1100 : 260} alt="" style={pic === "acorn" ? { width: 130, margin: 0 } : undefined} /></div>
);
/** Asks once more, in the same place, before something is deleted. */
export function Sure({ ask, yes, onYes, children }: { ask: string; yes: string; onYes: () => Promise<unknown> | void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  if (!open) return <button type="button" className="text bad" onClick={() => setOpen(true)}>{children}</button>;
  return (
    <span className="row" role="group" aria-label={ask}>
      <b>{ask}</b>
      <button type="button" className="btn bad" autoFocus disabled={busy} onClick={async () => { setBusy(true); await onYes(); setBusy(false); }}>{yes}</button>
      <button type="button" className="btn quiet" onClick={() => setOpen(false)}>Keep it</button>
    </span>
  );
}
