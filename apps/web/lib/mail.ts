import "server-only";

/** Email goes out through Resend. Without a key there is no "forgot password" page. */
export const mailOn = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function mail(to: string, subject: string, text: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
  });
  if (!r.ok) throw new Error(`mail refused: ${r.status}`);
}
