import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Door } from "@/components/door";
import { Forgot } from "@/components/sign";
import { resetOn } from "@/lib/auth";

export const metadata: Metadata = { title: "Forgot password" };
export const dynamic = "force-dynamic";
export default function Page() {
  if (!resetOn) notFound();
  return <Door title="Forgot it? Fine." say="Type your email and we’ll send a link to choose a new password." art="hole"><Forgot /></Door>;
}
