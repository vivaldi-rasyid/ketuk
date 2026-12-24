"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COLUMNS, STAGES, TRADES } from "@/lib/catalog";
import { allow, checkPassword, hashPassword, requireSession, signIn, signOut, switchTo } from "@/lib/auth";
import { one, run, tx } from "@/lib/db";
import { createDemo } from "@/lib/demo";
import { BadAddress, scan, type Report } from "@/lib/scanner";
import * as store from "@/lib/store";

export type State = { error?: string; ok?: string };
const text = (max: number, what: string) => z.string().trim().min(1, `Enter ${what}.`).max(max, `Keep ${what} under ${max} characters.`);
const optionalDate = z.union([z.literal(""), z.iso.date("Pick a valid date.")]);
const amount = z.coerce.number("Enter an amount in whole dollars.").int("Enter an amount in whole dollars.").min(0, "The amount can’t be negative.").max(10_000_000, "That amount is too large.");
const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(n) ? n : "/app");

/** Turns expected mistakes into a message and lets real faults through. */
async function attempt(fn: () => Promise<State | void>): Promise<State> {
  try { return (await fn()) ?? {}; } catch (e) {
    if (e instanceof store.UserError || e instanceof BadAddress) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0].message };
    throw e;
  }
}
const fields = (f: FormData) => Object.fromEntries([...f].filter(([, v]) => typeof v === "string"));
const mine = async (ws: string, project: string) => { if (!(await one("SELECT 1 FROM projects WHERE id=? AND workspace_id=?", [project, ws]))) throw new store.UserError("That project isn’t in this workspace."); };

export async function register(_: State, f: FormData): Promise<State> {
  const r = await attempt(async () => {
    const d = z.object({ name: text(60, "your name"), email: z.email("Enter a valid email address.").max(200).toLowerCase(), password: z.string().min(8, "Use at least 8 characters for the password.").max(200) }).parse(fields(f));
    if (!(await allow("register", 10))) throw new store.UserError("Too many new accounts from here. Wait ten minutes and try again.");
    const pass = await hashPassword(d.password), u = store.id();
    const ws = await tx(async (t) => {
      if (await t.one("SELECT 1 FROM users WHERE email=?", [d.email])) throw new store.UserError("There is already an account with this email. Sign in instead.");
      await t.run("INSERT INTO users (id,email,name,pass,created_at) VALUES (?,?,?,?,?)", [u, d.email, d.name, pass, Date.now()]);
      const w = await store.createWorkspace(t, { name: d.name, kind: "personal", owner: u });
      await store.addTokens(t, w, u, 5, "Welcome tokens");
      return w;
    });
    await signIn(u, ws);
  });
  if (r.error) return r;
  redirect(safeNext(f.get("next")));
}
export async function login(_: State, f: FormData): Promise<State> {
  const r = await attempt(async () => {
    const email = String(f.get("email") ?? "").trim().toLowerCase(), password = String(f.get("password") ?? "");
    if (!(await allow("login", 10))) throw new store.UserError("Too many tries. Wait ten minutes and try again.");
    const u = await one<{ id: string; pass: string | null }>("SELECT id, pass FROM users WHERE email=?", [email]);
    if (!(await checkPassword(password.slice(0, 200), u?.pass))) throw new store.UserError("Email and password don’t match.");
    const w = await one<{ id: string }>("SELECT w.id FROM workspaces w JOIN members m ON m.workspace_id=w.id WHERE m.user_id=? AND w.kind='personal'", [u!.id]);
    await signIn(u!.id, w!.id);
  });
  if (r.error) return r;
  redirect(safeNext(f.get("next")));
}
export async function startDemo(f: FormData) {
  if (!(await allow("demo", 20))) redirect("/login?busy=1");
  const d = await createDemo();
  await signIn(d.user, d.team);
  redirect(safeNext(f.get("next")));
}
export async function logout() { await signOut(); redirect("/"); }

export async function switchWorkspace(f: FormData) {
  const s = await requireSession(), to = String(f.get("workspace"));
  if (s.workspaces.some((w) => w.id === to)) await switchTo(to);
  redirect(safeNext(f.get("next")));
}
export async function unlock(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => { await store.unlockLead(s.ws.id, s.user.id, String(f.get("lead"))); });
  revalidatePath("/", "layout");
  return r;
}
export async function saveLead(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => {
    const d = z.object({ unlock: z.string(), stage: z.enum(STAGES.map((x) => x.id)), follow_up: optionalDate, value: amount, note: z.string().max(2000, "Keep the note under 2,000 characters.") }).parse(fields(f));
    if (!(await run("UPDATE unlocks SET stage=?, follow_up=?, value=?, note=? WHERE id=? AND workspace_id=?", [d.stage, d.follow_up || null, d.value, d.note, d.unlock, s.ws.id]))) throw new store.UserError("That lead isn’t in this workspace.");
    return { ok: "Saved." };
  });
  revalidatePath("/", "layout");
  return r;
}
export async function moveLead(unlockId: string, stage: string) {
  const s = await requireSession();
  if (STAGES.some((x) => x.id === stage)) await run("UPDATE unlocks SET stage=? WHERE id=? AND workspace_id=?", [stage, unlockId, s.ws.id]);
  revalidatePath("/pipeline");
}
export async function check(_: { error?: string; report?: Report }, f: FormData): Promise<{ error?: string; report?: Report }> {
  if (!(await allow("scan", 12))) return { error: "That’s a lot of checks. Wait a few minutes and try again." };
  try { return { report: await scan(String(f.get("url") ?? "").slice(0, 300)) }; }
  catch (e) { if (e instanceof BadAddress) return { error: e.message }; throw e; }
}
export async function addOwn(_: State, f: FormData): Promise<State> {
  const s = await requireSession("/scan");
  let lead = "";
  const r = await attempt(async () => {
    const d = z.object({ url: z.string().max(300), name: text(80, "the business name"), city: text(60, "the city"), trade: z.string().refine((t) => t in TRADES, "Pick a trade."), phone: z.string().trim().max(30, "That phone number is too long.") }).parse(fields(f));
    if (!(await allow("scan", 12))) throw new store.UserError("That’s a lot of checks. Wait a few minutes and try again.");
    const rep = await scan(d.url);
    if (!rep.problem) throw new store.UserError("The latest check found nothing wrong, so there is no lead to add.");
    lead = await store.addOwnLead(s.ws.id, s.user.id, { ...d, website: rep.url, score: rep.score, problem: rep.problem, findings: rep.findings });
  });
  if (r.error) return r;
  redirect(`/app?lead=${lead}`);
}
export async function requestCity(_: State, f: FormData): Promise<State> {
  return attempt(async () => {
    const city = text(80, "a city and country").parse(f.get("city"));
    if (!(await allow("city", 10))) throw new store.UserError("Too many requests. Try again later.");
    await run("INSERT INTO city_requests (city) VALUES (?) ON CONFLICT(city) DO UPDATE SET votes=votes+1", [city.toLowerCase()]);
    return { ok: `Noted. ${city} is on the list.` };
  });
}
export async function optOut(f: FormData) {
  const share = String(f.get("share"));
  await run("UPDATE leads SET opted_out=1 WHERE id=(SELECT lead_id FROM unlocks WHERE share=?) AND NOT EXISTS (SELECT 1 FROM unlocks u JOIN workspaces w ON w.id=u.workspace_id WHERE u.share=? AND w.demo=1)", [share, share]);
  redirect(`/r/${encodeURIComponent(share)}?removed=1`);
}

export async function newProject(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  let to = "";
  const r = await attempt(async () => {
    const d = z.object({ name: text(100, "a project name"), client: text(80, "the client’s name"), fee: amount, due: optionalDate, unlock: z.string().optional() }).parse(fields(f));
    to = await store.createProject(s.ws.id, s.user.id, { ...d, due: d.due || null, unlock: d.unlock || undefined });
  });
  if (r.error) return r;
  revalidatePath("/", "layout");
  redirect(`/projects/${to}`);
}
export async function saveProject(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => {
    const d = z.object({ project: z.string(), fee: amount, due: optionalDate }).parse(fields(f));
    await mine(s.ws.id, d.project);
    const shares = [...f].filter(([k]) => k.startsWith("share:")).map(([k, v]) => ({ user: k.slice(6), percent: Number(v || 0) }));
    await store.setShares(s.ws.id, d.project, shares);
    await run("UPDATE projects SET fee=?, due=? WHERE id=?", [d.fee, d.due || null, d.project]);
    return { ok: "Saved." };
  });
  revalidatePath("/projects", "layout");
  return r;
}
export async function addTask(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => {
    const d = z.object({ project: z.string(), title: text(140, "what needs doing") }).parse(fields(f));
    await mine(s.ws.id, d.project);
    await run("INSERT INTO tasks (id,project_id,title,created_at) VALUES (?,?,?,?)", [store.id(), d.project, d.title, Date.now()]);
  });
  revalidatePath("/projects", "layout");
  return r;
}
const OWN_TASK = "project_id IN (SELECT id FROM projects WHERE workspace_id=?)";
export async function moveTask(task: string, col: string) {
  const s = await requireSession();
  if (COLUMNS.some((c) => c.id === col)) await run(`UPDATE tasks SET col=? WHERE id=? AND ${OWN_TASK}`, [col, task, s.ws.id]);
  revalidatePath("/projects", "layout");
}
export async function assignTask(task: string, user: string) {
  const s = await requireSession();
  if (user && !(await one("SELECT 1 FROM members WHERE workspace_id=? AND user_id=?", [s.ws.id, user]))) return;
  await run(`UPDATE tasks SET assignee=? WHERE id=? AND ${OWN_TASK}`, [user || null, task, s.ws.id]);
  revalidatePath("/projects", "layout");
}
export async function deleteTask(task: string) {
  const s = await requireSession();
  await run(`DELETE FROM tasks WHERE id=? AND ${OWN_TASK}`, [task, s.ws.id]);
  revalidatePath("/projects", "layout");
}
export async function addComment(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => {
    const d = z.object({ project: z.string(), body: text(1000, "a message") }).parse(fields(f));
    await mine(s.ws.id, d.project);
    await run("INSERT INTO comments (id,project_id,user_id,body,created_at) VALUES (?,?,?,?,?)", [store.id(), d.project, s.user.id, d.body, Date.now()]);
  });
  revalidatePath("/projects", "layout");
  return r;
}

export async function createTeam(_: State, f: FormData): Promise<State> {
  const s = await requireSession("/team");
  const r = await attempt(async () => {
    const name = text(60, "a team name").parse(f.get("name"));
    if (s.workspaces.filter((w) => w.kind === "team" && w.role === "owner").length >= 5) throw new store.UserError("You already own five teams, which is the limit.");
    await switchTo(await tx((t) => store.createWorkspace(t, { name, kind: "team", owner: s.user.id, demo: !!s.ws.demo })));
  });
  if (r.error) return r;
  revalidatePath("/", "layout");
  redirect("/team");
}
export async function join(_: State, f: FormData): Promise<State> {
  const code = String(f.get("code"));
  const s = await requireSession(`/join/${code}`);
  const r = await attempt(async () => { await switchTo(await store.joinTeam(s.user.id, code)); });
  if (r.error) return r;
  redirect("/team");
}
export async function newInvite() {
  const s = await requireSession();
  if (s.owner) await run("UPDATE workspaces SET invite=? WHERE id=?", [store.secret(), s.ws.id]);
  revalidatePath("/team");
}
export async function removeMember(f: FormData) {
  const s = await requireSession(), who = String(f.get("user"));
  if (who !== s.user.id && !s.owner) return;
  await attempt(async () => { await store.leaveTeam(s.ws.id, who); });
  revalidatePath("/", "layout");
  redirect("/team");
}
export async function saveSkill(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const skill = String(f.get("skill") ?? "").trim().slice(0, 40);
  await run("UPDATE members SET skill=? WHERE workspace_id=? AND user_id=?", [skill, s.ws.id, s.user.id]);
  revalidatePath("/team");
  return { ok: "Saved." };
}
export async function moveTokens(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => {
    const n = Number(f.get("amount"));
    await store.transfer(s.user.id, String(f.get("from")), String(f.get("to")), n);
    return { ok: `Moved ${n} ${n === 1 ? "token" : "tokens"}.` };
  });
  revalidatePath("/", "layout");
  return r;
}
/** Demo billing. A payment provider’s webhook would call store.buy instead. */
export async function purchase(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => {
    if (!s.owner) throw new store.UserError("Only the owner of this workspace can buy tokens or change the plan.");
    await store.buy(s.ws.id, s.user.id, String(f.get("item")));
  });
  if (r.error) return r;
  revalidatePath("/", "layout");
  redirect("/settings?bought=1");
}
export async function setCancelled(f: FormData) {
  const s = await requireSession();
  if (s.owner) await run("UPDATE workspaces SET cancelled=? WHERE id=? AND plan<>'free'", [f.get("cancel") === "1" ? 1 : 0, s.ws.id]);
  revalidatePath("/settings");
}
export async function saveName(_: State, f: FormData): Promise<State> {
  const s = await requireSession();
  const r = await attempt(async () => { await run("UPDATE users SET name=? WHERE id=?", [text(60, "your name").parse(f.get("name")), s.user.id]); return { ok: "Saved." }; });
  revalidatePath("/", "layout");
  return r;
}
