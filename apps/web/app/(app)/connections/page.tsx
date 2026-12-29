import type { Metadata } from "next";
import { Suspense } from "react";
import { Links } from "@/components/links";

export const metadata: Metadata = { title: "Connections" };
export default function Page() {
  return <div className="stack"><div className="head"><div><h1>Connections</h1><p>Bring in what you’ve already saved in other places. It all turns up in the same search.</p></div></div><Suspense><Links /></Suspense></div>;
}
