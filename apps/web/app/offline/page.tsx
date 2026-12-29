import type { Metadata } from "next";
import { Offline } from "@/components/offline";

// public/sw.js keeps a copy of this page on the device and shows it when there is no internet.
// It is the same for everybody, so nothing personal is ever in the copy.
export const metadata: Metadata = { title: "No internet" };
export default function Page() { return <Offline />; }
