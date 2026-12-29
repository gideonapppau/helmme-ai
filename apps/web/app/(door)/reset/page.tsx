import type { Metadata } from "next";
import { Suspense } from "react";
import { Door } from "@/components/door";
import { Reset } from "@/components/sign";

// The address holds the reset code, so it must not be passed on to other sites.
export const metadata: Metadata = { title: "New password", referrer: "no-referrer" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Door title="Choose a new password." art="hug"><Suspense><Reset /></Suspense></Door>;
}
