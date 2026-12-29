import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bring } from "@/components/bring";
import { whoIs } from "@/lib/auth";

export const metadata: Metadata = { title: "Welcome" };
export default async function Page() {
  const who = await whoIs(await headers()).catch(() => null);
  if (!who) redirect("/sign-in");
  return (
    <div className="stack slim">
      <div className="head"><div><h1>You’re in, {who.name.split(" ")[0]}.</h1><p>Start with one thing. There’s nothing to sort.</p></div></div>
      <Bring />
      <ul className="rows">
        <li><div><h3>Save one thing</h3><p>A link, a note, a photo or a PDF.</p></div><Link className="btn" href="/save">Save something</Link></li>
        <li><div><h3>Bring what you have</h3><p>Your browser bookmarks, or your bookmarks on X.</p></div><Link className="btn quiet" href="/connections">Bring it in</Link></li>
      </ul>
      <div className="row" style={{ gap: 26 }}><Link className="text" href="/">Go to the search</Link><Link className="text" href="/about">See what else it does</Link></div>
    </div>
  );
}
