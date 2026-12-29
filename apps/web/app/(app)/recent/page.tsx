"use client";
import { None, Save, Sorry, Waiting } from "@/components/save";
import { useLoad } from "@/lib/api";
import { day, sorry, type Kept } from "@/lib/words";

export default function Recent() {
  const { data, failed, loading, again } = useLoad<{ items: Kept[] }>("/recent");
  const days = new Map<string, Kept[]>();
  for (const s of data?.items ?? []) { const d = day(s.captured_at); days.set(d, [...(days.get(d) ?? []), s]); }
  return (
    <div className="stack slim">
      <div className="head"><div><h1>Recent</h1><p>The last 20 things you saved.</p></div></div>
      {loading ? <Waiting n={5} /> : failed ? <Sorry again={again}>{sorry(failed, "Your saves didn’t load.")}</Sorry> : !days.size ? <None title="Nothing saved yet." go={["/save", "Save the first thing"]}>Whatever you save shows up here straight away.</None>
        : <div>{[...days].map(([d, saves]) => <section key={d} className="when"><h2>{d}</h2><ul className="saves">{saves.map((s) => <Save key={s.id} of={{ ...s, captured_at: undefined }} />)}</ul></section>)}</div>}
    </div>
  );
}
