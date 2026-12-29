import Link from "next/link";

/** The hm logo, from app/icon.svg. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo">
      <svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="27" fill="#fc4c01" /><path d="M23 22v55M23 55a13.5 13.5 0 0 1 27 0v22M50 55a13.5 13.5 0 0 1 27 0v22" fill="none" stroke="#fff" strokeWidth="11.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      helmme
    </Link>
  );
}
