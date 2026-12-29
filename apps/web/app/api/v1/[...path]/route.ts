import { API, accountsRequired, whoIs } from "@/lib/auth";

// Every call the pages make to the Go API goes through here. The browser only holds a cookie.
// This route turns it into the session token, so page code never sees the token.

const KEEP = ["content-type", "content-disposition", "content-length", "content-security-policy", "cache-control"];

/** Another website must not be able to post into your saves. The browser button (an extension) may. */
function fromUs(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin.startsWith("chrome-extension://")) return true;
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

async function pass(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (path.some((p) => p === "." || p === "..")) return new Response("not found", { status: 404 });
  const reads = req.method === "GET";
  if (!reads && !fromUs(req)) return new Response("not from here", { status: 403 });

  let who;
  try {
    who = await whoIs(req.headers);
  } catch {
    // Never fall back to the local saves because the check failed.
    return new Response("could not check who is signed in", { status: 503 });
  }
  if (!who && accountsRequired) return new Response("sign in first", { status: 401 });

  // A save made earlier without internet says whose it is. If somebody else is signed in now, it waits.
  const owner = who?.id ?? "local", meant = req.headers.get("x-helmme-owner");
  if (meant && meant !== owner) return new Response("this belongs to another account", { status: 409 });

  const headers = new Headers();
  const type = req.headers.get("content-type");
  if (type) headers.set("content-type", type);
  if (who) headers.set("authorization", `Bearer ${who.token}`);
  const where = `/v1/${path.map(encodeURIComponent).join("/")}`;
  let r: Response;
  try {
    r = await fetch(API + where + new URL(req.url).search, {
      method: req.method, headers, cache: "no-store", redirect: "manual",
      ...(!reads && req.body && { body: req.body, duplex: "half" }),
    } as RequestInit);
  } catch {
    return new Response("the helmme server is not running", { status: 502 });
  }

  // X sends people back here after they allow helmme. Take them to a page, not to JSON.
  if (where === "/v1/sources/x/oauth/callback")
    return new Response(null, { status: 303, headers: { Location: `/connections?x=${r.ok ? "connected" : "failed"}` } });

  const out = new Headers({ "x-content-type-options": "nosniff", "cache-control": "private, no-store", "x-helmme-owner": owner });
  for (const k of KEEP) if (r.headers.has(k)) out.set(k, r.headers.get(k)!);
  return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: out });
}
export { pass as GET, pass as POST, pass as PATCH, pass as DELETE };
