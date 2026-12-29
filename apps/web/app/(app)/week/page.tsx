"use client";
import Link from "next/link";
import { None, Save, Sorry, Waiting } from "@/components/save";
import { useLoad } from "@/lib/api";
import { count, sorry, type Kept } from "@/lib/words";

type Named = { name: string; count: number };
type Week = { saved_this_week: number; top_topics: Named[] | null; top_entities: Named[] | null; resurfaced: (Kept & { reason: string })[] | null; duplicate_groups: number; unopened_bookmarks: number };
export default function WeekPage() {
  const { data: w, failed, loading, again } = useLoad<Week>("/review");
  const about = [...(w?.top_topics ?? []).slice(0, 6), ...(w?.top_entities ?? []).slice(0, 5)].filter((a, i, all) => all.findIndex((b) => b.name.toLowerCase() === a.name.toLowerCase()) === i);
  return (
    <div className="stack slim">
      <div className="head"><div><h1>This week</h1>{w && w.saved_this_week > 0 && <p>You saved {count(w.saved_this_week, "thing")} in the last seven days.</p>}</div></div>
      {loading ? <Waiting /> : failed ? <Sorry again={again}>{sorry(failed, "This page didn’t load.")}</Sorry> : w && (
        <>
          {!w.saved_this_week && <None title="A quiet week." pic="acorn" go={["/save", "Save something"]}>You haven’t saved anything in the last seven days.</None>}
          {about.length > 0 && <section className="stack"><h2>Mostly about</h2><div className="chips">{about.map((t) => <Link key={t.name} className="chip" href={`/?q=${encodeURIComponent(t.name)}`}>{t.name}<b>{t.count}</b></Link>)}</div></section>}
          {(w.resurfaced?.length ?? 0) > 0 && <section className="stack"><h2>From a while ago</h2><ul className="saves">{w.resurfaced!.map((s) => <Save key={s.id} of={{ ...s, why: s.reason }} />)}</ul></section>}
          {(w.duplicate_groups > 0 || w.unopened_bookmarks > 0) && (
            <ul className="rows">
              {w.duplicate_groups > 0 && <li><div><h3>Saved more than once</h3><p>{count(w.duplicate_groups, "thing")}</p></div><Link className="btn quiet" href="/tidy">Clean up</Link></li>}
              {w.unopened_bookmarks > 0 && <li><div><h3>Bookmarks you haven’t opened here</h3><p>{count(w.unopened_bookmarks, "bookmark")}</p></div><Link className="btn quiet" href="/?q=source%3Abookmark">See them</Link></li>}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
