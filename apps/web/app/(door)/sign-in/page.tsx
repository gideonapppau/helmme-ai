import type { Metadata } from "next";
import { Suspense } from "react";
import { Door } from "@/components/door";
import { Sign } from "@/components/sign";
import { accountsOn, googleOn, resetOn } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Door title="Welcome back." say="Everything you saved is where you left it." art="hug"><Suspense><Sign on={accountsOn} google={googleOn} reset={resetOn} /></Suspense></Door>;
}
