import type { Metadata } from "next";
import { Suspense } from "react";
import { Door } from "@/components/door";
import { Sign } from "@/components/sign";
import { accountsOn, googleOn } from "@/lib/auth";

export const metadata: Metadata = { title: "Make an account" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Door title="Save it and forget it." say="Make an account and helmme does the remembering." art="hole"><Suspense><Sign up on={accountsOn} google={googleOn} reset={false} /></Suspense></Door>;
}
