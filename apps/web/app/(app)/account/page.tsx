import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Account } from "@/components/account";
import { googleOn, whoIs } from "@/lib/auth";

export const metadata: Metadata = { title: "Account" };
export default async function Page() {
  const who = await whoIs(await headers()).catch(() => null);
  if (!who) redirect("/sign-in?next=/account");
  return <Account name={who.name} email={who.email} google={googleOn} />;
}
