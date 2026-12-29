import Link from "next/link";
import { Door } from "@/components/door";

export default function NotFound() {
  return <Door title="He forgot where he put this page." art="hole"><div className="row" style={{ marginTop: 28 }}><Link className="btn" href="/">Go to the search</Link></div></Door>;
}
