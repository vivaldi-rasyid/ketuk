import { randomBytes, randomUUID } from "node:crypto";
import { MAX_SALES, PACKS, PLANS, type Finding, type PackId, type PlanId, type Problem } from "./catalog.ts";
import { all, one, tx, type Args, type Tx } from "./db.ts";

/** Something the person can act on. Its message is shown as is. */
export class UserError extends Error {}
export const id = () => randomUUID();
export const secret = () => randomBytes(12).toString("base64url");
const DAY = 86400000;

export type Workspace = { id: string; name: string; kind: "personal" | "team"; plan: PlanId; renews_at: number | null; cancelled: number; invite: string; demo: number };
export type Lead = {
  id: string; name: string; trade: string; city: string; country: string; address: string | null; phone: string | null; email: string | null; website: string | null;
  rating: number | null; reviews: number | null; score: number; problem: Problem; findings: Finding[]; checked_at: number; source: "demo" | "scan" | "own"; opted_out: number;
};
/** What anyone may see before unlocking. Contact details never leave the server in this shape. */
export type LeadPreview = Pick<Lead, "id" | "trade" | "city" | "country" | "rating" | "reviews" | "score" | "problem" | "findings" | "checked_at" | "source"> & { name: string | null; hasPhone: boolean; hasEmail: boolean };
export type Unlock = { id: string; lead_id: string; workspace_id: string; user_id: string; stage: string; note: string; follow_up: string | null; value: number; share: string; locked_until: number; created_at: number };

type Row = Omit<Lead, "findings"> & { findings: string };
const toLead = (r: Row): Lead => ({ ...r, findings: JSON.parse(r.findings) });

export async function createWorkspace(t: Tx, o: { name: string; kind: "personal" | "team"; owner: string; demo?: boolean; plan?: PlanId; skill?: string }) {
  const ws = id(), now = Date.now(), plan = o.plan ?? "free";
  await t.run("INSERT INTO workspaces (id,name,kind,plan,renews_at,invite,demo,created_at) VALUES (?,?,?,?,?,?,?,?)", [ws, o.name, o.kind, plan, plan === "free" ? null : now + 30 * DAY, secret(), o.demo ? 1 : 0, now]);
  await t.run("INSERT INTO members (workspace_id,user_id,role,skill,joined_at) VALUES (?,?,'owner',?,?)", [ws, o.owner, o.skill ?? "", now]);
  return ws;
}
export const addTokens = (t: Tx, ws: string, user: string | null, delta: number, reason: string) =>
  t.run("INSERT INTO ledger (workspace_id,user_id,delta,reason,created_at) VALUES (?,?,?,?,?)", [ws, user, delta, reason, Date.now()]);
const SUM = "SELECT COALESCE(SUM(delta),0) AS n FROM ledger WHERE workspace_id = ?";
export const balance = async (ws: string) => Number((await one<{ n: number }>(SUM, [ws]))!.n);
const balanceIn = async (t: Tx, ws: string) => Number((await t.one<{ n: number }>(SUM, [ws]))!.n);

/** Adds the month’s tokens once the plan’s period has passed, or ends a cancelled plan. */
export async function renewIfDue(ws: Workspace) {
  if (ws.plan === "free" || !ws.renews_at || ws.renews_at > Date.now()) return;
  await tx(async (t) => {
    const now = Date.now();
    const w = await t.one<Workspace>("SELECT * FROM workspaces WHERE id = ?", [ws.id]);
    if (!w || w.plan === "free" || !w.renews_at || w.renews_at > now) return;
    if (w.cancelled) { await t.run("UPDATE workspaces SET plan='free', renews_at=NULL, cancelled=0 WHERE id=?", [w.id]); return; }
    await t.run("UPDATE workspaces SET renews_at=? WHERE id=?", [now + 30 * DAY, w.id]);
    await addTokens(t, w.id, null, PLANS[w.plan].tokens, `${PLANS[w.plan].name} plan, monthly tokens`);
  });
}

export async function buy(ws: string, user: string, item: string) {
  await tx(async (t) => {
    if (Object.hasOwn(PACKS, item)) { const p = PACKS[item as PackId]; await addTokens(t, ws, user, p.tokens, `Token pack, ${p.name}`); return; }
    if (!Object.hasOwn(PLANS, item) || item === "free") throw new UserError("That plan doesn’t exist.");
    const plan = item as PlanId;
    const w = await t.one<Workspace>("SELECT * FROM workspaces WHERE id=?", [ws]);
    if (w!.plan === plan && !w!.cancelled) throw new UserError("This workspace is already on that plan.");
    if (w!.plan === plan) { await t.run("UPDATE workspaces SET cancelled=0 WHERE id=?", [ws]); return; }
    await t.run("UPDATE workspaces SET plan=?, renews_at=?, cancelled=0 WHERE id=?", [plan, Date.now() + 30 * DAY, ws]);
    await addTokens(t, ws, user, PLANS[plan].tokens, `${PLANS[plan].name} plan, first month`);
  });
}

export async function transfer(user: string, from: string, to: string, amount: number) {
  if (!Number.isInteger(amount) || amount < 1) throw new UserError("Enter a whole number of tokens, 1 or more.");
  if (from === to) throw new UserError("Pick a different workspace.");
  await tx(async (t) => {
    const names = await t.all<{ id: string; name: string; role: string }>("SELECT w.id, w.name, m.role FROM members m JOIN workspaces w ON w.id=m.workspace_id WHERE m.user_id=? AND w.id IN (?,?)", [user, from, to]);
    const a = names.find((n) => n.id === from), b = names.find((n) => n.id === to);
    if (!a || !b) throw new UserError("You need to be a member of both workspaces.");
    if (a.role !== "owner") throw new UserError("Only the owner can move tokens out of a workspace.");
    const have = await balanceIn(t, from);
    if (have < amount) throw new UserError(`${a.name} has ${have} tokens, so ${amount} is too many.`);
    await addTokens(t, from, user, -amount, `Moved to ${b.name}`);
    await addTokens(t, to, user, amount, `Moved from ${a.name}`);
  });
}

/** One token, one lead. Demo workspaces play in a sandbox: they never lock or use up a lead for others. */
export async function unlockLead(ws: string, user: string, leadId: string) {
  return tx(async (t) => {
    const now = Date.now();
    const old = await t.one<{ id: string }>("SELECT id FROM unlocks WHERE workspace_id=? AND lead_id=?", [ws, leadId]);
    if (old) return old.id;
    const lead = await t.one<Row>("SELECT * FROM leads WHERE id=? AND opted_out=0 AND source<>'own'", [leadId]);
    if (!lead) throw new UserError("This lead is no longer available.");
    const w = (await t.one<Workspace>("SELECT * FROM workspaces WHERE id=?", [ws]))!;
    const sold = (await t.one<{ n: number; locked: number }>("SELECT COUNT(*) AS n, COALESCE(MAX(u.locked_until),0) AS locked FROM unlocks u JOIN workspaces w ON w.id=u.workspace_id WHERE u.lead_id=? AND w.demo=0", [leadId]))!;
    if (!w.demo && sold.locked > now) throw new UserError("Another member just locked this lead. No token was used.");
    if (!w.demo && sold.n >= MAX_SALES) throw new UserError("This lead has reached its limit of three members. No token was used.");
    if ((await balanceIn(t, ws)) < 1) throw new UserError("This workspace is out of tokens. Get more under Settings.");
    await addTokens(t, ws, user, -1, `Unlocked ${lead.name}`);
    return insertUnlock(t, ws, user, leadId, PLANS[w.plan].lockDays);
  });
}
async function insertUnlock(t: Tx, ws: string, user: string, lead: string, days: number) {
  const u = id(), now = Date.now();
  await t.run("INSERT INTO unlocks (id,lead_id,workspace_id,user_id,share,locked_until,created_at) VALUES (?,?,?,?,?,?,?)", [u, lead, ws, user, secret(), now + days * DAY, now]);
  return u;
}
/** A business the team found and checked itself. Private to the workspace and free. */
export async function addOwnLead(ws: string, user: string, l: { name: string; trade: string; city: string; phone: string; website: string; score: number; problem: Problem; findings: Finding[] }) {
  return tx(async (t) => {
    const lead = id();
    await t.run("INSERT INTO leads (id,name,trade,city,country,phone,website,score,problem,findings,checked_at,source) VALUES (?,?,?,?,'',?,?,?,?,?,?,'own')", [lead, l.name, l.trade, l.city, l.phone || null, l.website, l.score, l.problem, JSON.stringify(l.findings), Date.now()]);
    await insertUnlock(t, ws, user, lead, 0);
    return lead;
  });
}

export type Filters = { country?: string; city?: string; trade?: string; problem?: string; strong?: boolean };
const OPEN = `l.opted_out=0 AND l.source<>'own' AND (
  EXISTS (SELECT 1 FROM unlocks me WHERE me.lead_id=l.id AND me.workspace_id=?)
  OR (SELECT COUNT(*) FROM unlocks u JOIN workspaces w ON w.id=u.workspace_id WHERE u.lead_id=l.id AND w.demo=0) < ${MAX_SALES}
  AND NOT EXISTS (SELECT 1 FROM unlocks u JOIN workspaces w ON w.id=u.workspace_id WHERE u.lead_id=l.id AND w.demo=0 AND u.locked_until > ?))`;

const preview = (l: Lead, unlocked: boolean): LeadPreview => ({
  id: l.id, trade: l.trade, city: l.city, country: l.country, rating: l.rating, reviews: l.reviews, score: l.score, problem: l.problem, findings: l.findings, checked_at: l.checked_at, source: l.source,
  name: unlocked ? l.name : null, hasPhone: !!l.phone, hasEmail: !!l.email,
});
export async function browse(ws: string | null, f: Filters, limit = 40) {
  const where = [OPEN], args: Args = [ws ?? "", Date.now()];
  for (const k of ["country", "city", "trade", "problem"] as const) if (f[k]) { where.push(`l.${k}=?`); args.push(f[k]!); }
  if (f.strong) where.push("l.problem IN ('hacked','domain','offline','insecure','empty')");
  const cond = where.join(" AND ");
  const [rows, count] = await Promise.all([
    all<Row & { mine: number }>(`SELECT l.*, EXISTS (SELECT 1 FROM unlocks x WHERE x.lead_id=l.id AND x.workspace_id=?) AS mine FROM leads l WHERE ${cond} ORDER BY l.score DESC, l.reviews DESC, l.id LIMIT ?`, [ws ?? "", ...args, limit]),
    one<{ n: number }>(`SELECT COUNT(*) AS n FROM leads l WHERE ${cond}`, args),
  ]);
  return { leads: rows.map((r) => preview(toLead(r), !!r.mine)), total: Number(count!.n) };
}
export async function getLead(ws: string | null, leadId: string): Promise<{ preview: LeadPreview; full?: Lead; unlock?: Unlock } | null> {
  const row = await one<Row>("SELECT * FROM leads WHERE id=?", [leadId]);
  if (!row) return null;
  const unlock = ws ? await one<Unlock>("SELECT * FROM unlocks WHERE lead_id=? AND workspace_id=?", [leadId, ws]) : undefined;
  if (!unlock && (row.source === "own" || row.opted_out)) return null;
  const lead = toLead(row);
  return { preview: preview(lead, !!unlock), full: unlock ? lead : undefined, unlock };
}
export const facets = () => all<{ country: string; city: string; n: number; strong: number }>("SELECT country, city, COUNT(*) AS n, SUM(problem IN ('hacked','domain','offline','insecure','empty')) AS strong FROM leads WHERE opted_out=0 AND source<>'own' GROUP BY country, city ORDER BY country, city");
export const tradeList = async () => (await all<{ trade: string }>("SELECT DISTINCT trade FROM leads WHERE source<>'own' AND opted_out=0 ORDER BY trade")).map((t) => t.trade);
export const pipeline = async (ws: string) =>
  (await all<Row & { unlock_id: string; stage: string; note: string; follow_up: string | null; value: number; unlocked_at: number; who: string }>(
    "SELECT l.*, u.id AS unlock_id, u.stage, u.note, u.follow_up, u.value, u.created_at AS unlocked_at, p.name AS who FROM unlocks u JOIN leads l ON l.id=u.lead_id JOIN users p ON p.id=u.user_id WHERE u.workspace_id=? ORDER BY l.score DESC", [ws]))
    .map((r) => ({ ...r, findings: JSON.parse(r.findings) as Finding[] }));

export async function byShare(share: string) {
  const row = await one<Row & { ws_name: string; plan: PlanId; demo: number }>("SELECT l.*, w.name AS ws_name, w.plan, w.demo FROM unlocks u JOIN leads l ON l.id=u.lead_id JOIN workspaces w ON w.id=u.workspace_id WHERE u.share=?", [share]);
  return row ? { lead: toLead(row), from: row.ws_name, demo: !!row.demo, whiteLabel: PLANS[row.plan].whiteLabel } : null;
}

const FIX: Record<Problem, string> = {
  hacked: "Remove the spam and close the way in", domain: "Recover the domain or register a new one", offline: "Move the site to working hosting", insecure: "Install a valid certificate and force https",
  empty: "Write the homepage content", social: "Set up their own domain", mobile: "Design the phone layout first", outdated: "Replace the old software", slow: "Get the homepage under 2 seconds", search: "Write page titles and descriptions",
};
export async function createProject(ws: string, user: string, p: { name: string; client: string; fee: number; due: string | null; unlock?: string }) {
  return tx(async (t) => {
    let findings: Finding[] = [];
    if (p.unlock) {
      const u = await t.one<{ findings: string }>("SELECT l.findings FROM unlocks u JOIN leads l ON l.id=u.lead_id WHERE u.id=? AND u.workspace_id=?", [p.unlock, ws]);
      if (!u) throw new UserError("That lead isn’t in this workspace.");
      const old = await t.one<{ id: string }>("SELECT id FROM projects WHERE unlock_id=?", [p.unlock]);
      if (old) return old.id;
      findings = JSON.parse(u.findings);
      await t.run("UPDATE unlocks SET stage='won' WHERE id=?", [p.unlock]);
    }
    const pid = id(), now = Date.now();
    await t.run("INSERT INTO projects (id,workspace_id,unlock_id,name,client,fee,due,created_at) VALUES (?,?,?,?,?,?,?,?)", [pid, ws, p.unlock ?? null, p.name, p.client, p.fee, p.due, now]);
    const tasks = ["Kick-off call: goals, photos, access", ...new Set(findings.map((f) => FIX[f.kind])), "Build the pages", "Client review", "Launch and hand over"];
    for (const [i, title] of tasks.entries()) await t.run("INSERT INTO tasks (id,project_id,title,created_at) VALUES (?,?,?,?)", [id(), pid, title, now + i]);
    await t.run("INSERT INTO shares (project_id,user_id,percent) VALUES (?,?,100)", [pid, user]);
    return pid;
  });
}

export async function joinTeam(user: string, invite: string) {
  return tx(async (t) => {
    const w = await t.one<Workspace>("SELECT * FROM workspaces WHERE invite=? AND kind='team'", [invite]);
    if (!w) throw new UserError("This invite link is no longer valid. Ask for a new one.");
    if (await t.one("SELECT 1 FROM members WHERE workspace_id=? AND user_id=?", [w.id, user])) return w.id;
    const n = Number((await t.one<{ n: number }>("SELECT COUNT(*) AS n FROM members WHERE workspace_id=?", [w.id]))!.n);
    if (n >= PLANS[w.plan].seats) throw new UserError(`${w.name} has no free seats. The owner can upgrade the plan to add more people.`);
    await t.run("INSERT INTO members (workspace_id,user_id,role,joined_at) VALUES (?,?,'member',?)", [w.id, user, Date.now()]);
    return w.id;
  });
}
export async function leaveTeam(ws: string, user: string) {
  await tx(async (t) => {
    const m = await t.one<{ role: string; kind: string }>("SELECT m.role, w.kind FROM members m JOIN workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=?", [ws, user]);
    if (!m) return;
    if (m.role === "owner" || m.kind === "personal") throw new UserError("The owner can’t leave their own workspace.");
    await t.run("DELETE FROM members WHERE workspace_id=? AND user_id=?", [ws, user]);
    await t.run("UPDATE tasks SET assignee=NULL WHERE assignee=? AND project_id IN (SELECT id FROM projects WHERE workspace_id=?)", [user, ws]);
    await t.run("DELETE FROM shares WHERE user_id=? AND project_id IN (SELECT id FROM projects WHERE workspace_id=?)", [user, ws]);
  });
}
export async function setShares(ws: string, project: string, shares: { user: string; percent: number }[]) {
  if (shares.some((s) => !Number.isInteger(s.percent) || s.percent < 0 || s.percent > 100)) throw new UserError("Each share must be a whole number from 0 to 100.");
  const sum = shares.reduce((n, s) => n + s.percent, 0);
  if (sum !== 100) throw new UserError(`Shares add up to ${sum}%. They need to add up to 100%.`);
  await tx(async (t) => {
    if (!(await t.one("SELECT 1 FROM projects WHERE id=? AND workspace_id=?", [project, ws]))) throw new UserError("That project isn’t in this workspace.");
    const ok = new Set((await t.all<{ user_id: string }>("SELECT user_id FROM members WHERE workspace_id=?", [ws])).map((m) => m.user_id));
    if (shares.some((s) => !ok.has(s.user))) throw new UserError("One of these people is no longer in the team. Reload the page.");
    await t.run("DELETE FROM shares WHERE project_id=?", [project]);
    for (const s of shares) if (s.percent) await t.run("INSERT INTO shares (project_id,user_id,percent) VALUES (?,?,?)", [project, s.user, s.percent]);
  });
}
