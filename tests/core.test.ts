import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
process.env.DATABASE_URL = `file:${join(mkdtempSync(join(tmpdir(), "ketuk-")), "t.db").replaceAll("\\", "/")}`;
const { inspect, isPublic, parseAddress, BadAddress } = await import("../lib/scanner.ts");
const { all, one, run, tx } = await import("../lib/db.ts");
const s = await import("../lib/store.ts");
const { seedLeads } = await import("../lib/seed.ts");

const kinds = (h: string) => inspect(h, 2026).map((f) => f.kind);
const good = `<title>Shop</title><meta name="viewport" content="x"><meta name="description" content="x"><p>${"Fresh bread every day. ".repeat(10)}</p><footer>© 2012-2026 Shop</footer>`;
async function person(name: string, tokens = 5) {
  const u = s.id();
  await run("INSERT INTO users (id,email,name,created_at) VALUES (?,?,?,?)", [u, `${u}@x.example`, name, 1]);
  const ws = await tx(async (t) => { const w = await s.createWorkspace(t, { name, kind: "personal", owner: u }); await s.addTokens(t, w, u, tokens, "start"); return w; });
  return { u, ws };
}

test("a healthy page has no findings", () => assert.deepEqual(kinds(good), []));
test("each page problem is recognised", () => {
  assert.ok(kinds(good + "slot gacor maxwin").includes("hacked"));
  assert.ok(!kinds(good + "an article about togel").includes("hacked"), "one mention is not a hack");
  assert.ok(kinds("<title>x</title>This domain is for sale").includes("domain"));
  assert.ok(kinds("<title>x</title><p>Coming soon</p>").includes("empty"));
  assert.ok(kinds(good.replace("viewport", "v")).includes("mobile"));
  assert.ok(kinds(good.replace("2012-2026", "2014")).includes("outdated"));
});
test("the scanner refuses private and odd addresses", () => {
  for (const ip of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "fd00::1", "::ffff:127.0.0.1", "2002:7f00:1::"]) assert.equal(isPublic(ip), false, ip);
  assert.equal(isPublic("93.184.216.34"), true);
  for (const bad of ["localhost", "http://127.0.0.1", "http://2130706433", "file:///etc/passwd", "example.com:8080", "http://a:b@example.com", ""]) assert.throws(() => parseAddress(bad), BadAddress, bad);
  assert.equal(parseAddress("example.com").href, "https://example.com/");
});
test("seed data is fictional and stable", () => {
  const a = seedLeads();
  assert.ok(a.length > 150);
  assert.deepEqual(a, seedLeads());
  assert.equal(new Set(a.map((l) => l.id)).size, a.length);
  assert.ok(a.every((l) => l.website.endsWith(".example")));
});
test("previews never contain contact details", async () => {
  const { ws } = await person("Peek");
  const { leads } = await s.browse(ws, {}, 5);
  for (const l of leads) { assert.equal(l.name, null); for (const k of ["phone", "email", "website", "address"]) assert.ok(!(k in l), k); }
});
test("ten unlocks at once on five tokens spend exactly five", async () => {
  const { u, ws } = await person("Racer");
  const { leads } = await s.browse(ws, {}, 10);
  const r = await Promise.allSettled(leads.map((l) => s.unlockLead(ws, u, l.id)));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 5);
  assert.equal(await s.balance(ws), 0);
});
test("two workspaces racing for one lead: one wins, the other keeps its token", async () => {
  const a = await person("A"), b = await person("B");
  const lead = (await s.browse(a.ws, {}, 1)).leads[0].id;
  const r = await Promise.allSettled([s.unlockLead(a.ws, a.u, lead), s.unlockLead(b.ws, b.u, lead)]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await s.balance(a.ws)) + (await s.balance(b.ws)), 9);
  const loser = r[0].status === "fulfilled" ? b : a;
  assert.ok(!(await s.browse(loser.ws, {}, 500)).leads.some((l) => l.id === lead), "locked lead is hidden from others");
});
test("unlocking twice costs one token", async () => {
  const { u, ws } = await person("Twice");
  const lead = (await s.browse(ws, {}, 1)).leads[0].id;
  assert.equal(await s.unlockLead(ws, u, lead), await s.unlockLead(ws, u, lead));
  assert.equal(await s.balance(ws), 4);
});
test("moving tokens keeps the total and needs ownership", async () => {
  const a = await person("Owner"), b = await person("Mate");
  const team = await tx((t) => s.createWorkspace(t, { name: "Team", kind: "team", owner: a.u }));
  await s.transfer(a.u, a.ws, team, 3);
  assert.deepEqual([await s.balance(a.ws), await s.balance(team)], [2, 3]);
  await assert.rejects(s.transfer(a.u, a.ws, team, 3), /too many/);
  await assert.rejects(s.transfer(a.u, a.ws, team, -3), /whole number/);
  const { invite } = (await one<{ invite: string }>("SELECT invite FROM workspaces WHERE id=?", [team]))!;
  await s.joinTeam(b.u, invite);
  await assert.rejects(s.transfer(b.u, team, b.ws, 1), /Only the owner/);
  await assert.rejects(s.joinTeam((await person("Third")).u, invite), /no free seats/);
});
test("a due plan renews once, a cancelled plan ends", async () => {
  const { u, ws } = await person("Sub", 0);
  await s.buy(ws, u, "starter");
  await run("UPDATE workspaces SET renews_at=1 WHERE id=?", [ws]);
  const w = (await one<import("../lib/store.ts").Workspace>("SELECT * FROM workspaces WHERE id=?", [ws]))!;
  await Promise.all([s.renewIfDue(w), s.renewIfDue(w), s.renewIfDue(w)]);
  assert.equal(await s.balance(ws), 150);
  await run("UPDATE workspaces SET renews_at=1, cancelled=1 WHERE id=?", [ws]);
  await s.renewIfDue(w);
  assert.equal((await one<{ plan: string }>("SELECT plan FROM workspaces WHERE id=?", [ws]))!.plan, "free");
});
test("a won lead becomes one project with tasks from its evidence", async () => {
  const { u, ws } = await person("Builder");
  const lead = (await s.browse(ws, { problem: "insecure" }, 1)).leads[0];
  const unlock = await s.unlockLead(ws, u, lead.id);
  const p = { name: "Site", client: "Client", fee: 1500, due: null, unlock };
  const pid = await s.createProject(ws, u, p);
  assert.equal(await s.createProject(ws, u, p), pid);
  assert.ok((await all<{ title: string }>("SELECT title FROM tasks WHERE project_id=?", [pid])).some((t) => /certificate/.test(t.title)));
  await assert.rejects(s.setShares(ws, pid, [{ user: u, percent: 60 }]), /add up to 60%/);
  await assert.rejects(s.setShares("other", pid, [{ user: u, percent: 100 }]), /isn’t in this workspace/);
});
