/**
 * Who may use this instance. Closed by default: set ALLOWED_EMAILS in `functions/.env`
 * (comma separated), or `*` to let anyone who can sign in use it — your keys, your bill.
 */
export function isAllowed(email: string | undefined, list: string | undefined = process.env.ALLOWED_EMAILS): boolean {
  const entries = (list ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (entries.includes("*")) return true;
  const mine = email?.trim().toLowerCase();
  return !!mine && entries.includes(mine);
}
