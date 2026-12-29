import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { Pool } from "pg";
import { mail, mailOn } from "./mail";

export const API = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8081";

/** Accounts work once BETTER_AUTH_SECRET is set and migration 030 has run. */
export const accountsOn = Boolean(process.env.BETTER_AUTH_SECRET);
/** For a copy many people use. Set the same value on the API, or it will serve the local saves to anybody. */
export const accountsRequired = /^(1|true|yes)$/i.test(process.env.ACCOUNTS_REQUIRED ?? "");
export const googleOn = Boolean(accountsOn && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const resetOn = accountsOn && mailOn;

const make = () => betterAuth({
  appName: "helmme",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: new Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://helmme:helmme@localhost:5433/helmme" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    ...(mailOn && {
      sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) =>
        mail(user.email, "Choose a new helmme password", `Open this link to choose a new password:\n\n${url}\n\nIt works for one hour. If you didn't ask for it, you can ignore this email.`),
    }),
  },
  ...(googleOn && {
    socialProviders: { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } },
  }),
  // Emails aren't confirmed, so somebody could sign up with your address first. Google is only
  // joined to an account from the Account page, by the person already signed in.
  account: { accountLinking: { enabled: true, disableImplicitLinking: true } },
  user: {
    deleteUser: {
      enabled: true,
      // The saves go first. If that fails, the account stays so it can be tried again.
      beforeDelete: async (_user, request) => {
        const who = request && (await whoIs(request.headers));
        const r = who && (await fetch(`${API}/v1/account`, { method: "DELETE", headers: { Authorization: `Bearer ${who.token}` } }));
        if (!r || !r.ok) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Your saves could not be deleted, so the account was kept." });
      },
    },
  },
});

let made: ReturnType<typeof make> | undefined;
export const auth = () => (made ??= make());

export type Who = { token: string; id: string; name: string; email: string };
/** Who is asking? null means nobody is signed in. Throws when the database can't say. */
export async function whoIs(headers: Headers): Promise<Who | null> {
  if (!accountsOn || !headers.get("cookie")) return null;
  const s = await auth().api.getSession({ headers });
  return s && { token: s.session.token, id: s.user.id, name: s.user.name, email: s.user.email };
}
