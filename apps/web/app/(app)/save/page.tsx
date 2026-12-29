import type { Metadata } from "next";
import Link from "next/link";
import { Saver, StillHere } from "@/components/saver";

export const metadata: Metadata = { title: "Save something" };
export default function SavePage() {
  return (
    <div className="stack slim">
      <div className="head"><div><h1>Save something</h1><p>Leave it as it is. There’s nothing to name, tag or sort.</p></div></div>
      <Saver />
      <StillHere />
      <p className="soft">Already have things saved in your browser or on X? <Link href="/connections">Bring them here</Link>.</p>
    </div>
  );
}
