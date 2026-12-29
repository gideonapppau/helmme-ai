import { accountsOn, auth } from "@/lib/auth";

const handle = (req: Request) => (accountsOn ? auth().handler(req) : Response.json({ message: "Accounts aren't switched on for this copy of helmme." }, { status: 503 }));
export { handle as GET, handle as POST };
