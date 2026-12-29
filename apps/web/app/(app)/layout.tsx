import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Frame } from "@/components/frame";
import { accountsOn, accountsRequired, whoIs } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const who = await whoIs(await headers()).catch(() => null);
  if (!who && accountsRequired) redirect("/sign-in");
  return <Frame who={who && { id: who.id, name: who.name, email: who.email }} accounts={accountsOn}>{children}</Frame>;
}
