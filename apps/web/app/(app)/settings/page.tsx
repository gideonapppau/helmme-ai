import type { Metadata } from "next";
import { headers } from "next/headers";
import { Settings } from "@/components/settings";
import { accountsOn, whoIs } from "@/lib/auth";

export const metadata: Metadata = { title: "Settings" };
export default async function Page() {
  const who = await whoIs(await headers()).catch(() => null);
  return <Settings email={who?.email} accounts={accountsOn} />;
}
