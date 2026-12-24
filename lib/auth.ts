import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { all, one, run } from "./db.ts";
import { renewIfDue, type Workspace } from "./store.ts";

const COOKIE = "ketuk_session";
const LIFE = 30 * 86400000;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const derive = (p: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(p, salt, 32, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(p: string) { const salt = randomBytes(16); return `${salt.toString("hex")}:${(await derive(p, salt)).toString("hex")}`; }
export async function checkPassword(p: string, stored: string | null | undefined) {
  // Do the same work for unknown accounts, so timing doesn’t reveal which emails exist.
  const [salt, key] = (stored ?? `${"0".repeat(32)}:${"0".repeat(64)}`).split(":");
  return timingSafeEqual(await derive(p, Buffer.from(salt, "hex")), Buffer.from(key, "hex")) && !!stored;
}

export async function signIn(user: string, workspace: string) {
  const token = randomBytes(32).toString("base64url");
  await run("INSERT INTO sessions (hash,user_id,workspace_id,expires_at) VALUES (?,?,?,?)", [hash(token), user, workspace, Date.now() + LIFE]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: LIFE / 1000 });
}
export async function signOut() {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  if (t) await run("DELETE FROM sessions WHERE hash=?", [hash(t)]);
  jar.delete(COOKIE);
}
export async function switchTo(workspace: string) {
  const t = (await cookies()).get(COOKIE)?.value;
  if (t) await run("UPDATE sessions SET workspace_id=? WHERE hash=?", [workspace, hash(t)]);
}

export type Membership = Workspace & { role: "owner" | "member" };
export type Session = { user: { id: string; name: string; email: string }; ws: Membership; workspaces: Membership[]; owner: boolean };
export const getSession = cache(async (): Promise<Session | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const s = await one<{ id: string; name: string; email: string; workspace_id: string }>("SELECT u.id,u.name,u.email,s.workspace_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires_at>?", [hash(t), Date.now()]);
  if (!s) return null;
  const workspaces = await all<Membership>("SELECT w.*, m.role FROM members m JOIN workspaces w ON w.id=m.workspace_id WHERE m.user_id=? ORDER BY w.kind, w.created_at", [s.id]);
  // Someone removed from a team falls back to their personal workspace.
  const ws = workspaces.find((w) => w.id === s.workspace_id) ?? workspaces[0];
  if (!ws) return null;
  await renewIfDue(ws);
  return { user: { id: s.id, name: s.name, email: s.email }, ws, workspaces, owner: ws.role === "owner" };
});
export async function requireSession(next = "/app"): Promise<Session> {
  return (await getSession()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

const hits = new Map<string, number[]>();
/** Counts per server process. Enough to slow down guessing; put a shared store behind it if you run several servers. */
export async function allow(what: string, max: number, windowMs = 600000) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `${what}:${ip}`, now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  recent.push(now); hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > windowMs) hits.delete(k);
  return true;
}
