import { all, run, tx } from "./db.ts";
import { addTokens, createProject, createWorkspace, id, setShares, unlockLead } from "./store.ts";

const MATES = [["demo-raka", "Raka Pradana", "Design"], ["demo-elin", "Elin Hart", "Copy and photos"], ["demo-tomas", "Tomas Vieira", "Development"]] as const;

/** A private playground per visitor, already in the middle of things. Removed after two days. */
export async function createDemo() {
  const now = Date.now(), u = id();
  await cleanUp(now - 2 * 86400000);
  const { personal, team } = await tx(async (t) => {
    for (const [i, name] of MATES) await t.run("INSERT OR IGNORE INTO users (id,email,name,created_at) VALUES (?,?,?,?)", [i, `${i}@demo.invalid`, name, now]);
    await t.run("INSERT INTO users (id,email,name,created_at) VALUES (?,?,?,?)", [u, `demo-${u}@demo.invalid`, "Demo visitor", now]);
    const personal = await createWorkspace(t, { name: "Demo visitor", kind: "personal", owner: u, demo: true });
    await addTokens(t, personal, u, 5, "Welcome tokens");
    const team = await createWorkspace(t, { name: "Lantai Dua Studio", kind: "team", owner: u, demo: true, plan: "pro", skill: "Sales" });
    for (const [i, , skill] of MATES) await t.run("INSERT INTO members (workspace_id,user_id,role,skill,joined_at) VALUES (?,?,'member',?,?)", [team, i, skill, now]);
    await addTokens(t, team, u, 200, "Pro plan, first month");
    return { personal, team };
  });
  const leads = await all<{ id: string; name: string }>("SELECT id,name FROM leads WHERE source='demo' AND opted_out=0 AND problem IN ('hacked','insecure','mobile','domain') ORDER BY score DESC LIMIT 9");
  const stages = ["won", "won", "proposal", "interested", "interested", "contacted", "contacted", "new", "lost"];
  const values = [1800, 1200, 1500, 900, 1400, 0, 0, 0, 0];
  const made: string[] = [];
  for (const [i, l] of leads.entries()) {
    const un = await unlockLead(team, i % 3 ? MATES[0][0] : u, l.id);
    const due = i > 1 && i < 7 ? new Date(now + (i - 3) * 86400000).toISOString().slice(0, 10) : null;
    await run("UPDATE unlocks SET stage=?, value=?, follow_up=?, note=? WHERE id=?", [stages[i], values[i], due, i === 3 ? "Owner asked for two examples. Send the mock-up first." : "", un]);
    if (stages[i] === "won") made.push(await createProject(team, u, { name: `New website for ${l.name}`, client: l.name, fee: values[i], due: new Date(now + (i + 2) * 7 * 86400000).toISOString().slice(0, 10), unlock: un }));
  }
  if (made[0]) {
    await setShares(team, made[0], [{ user: u, percent: 25 }, { user: MATES[0][0], percent: 30 }, { user: MATES[1][0], percent: 10 }, { user: MATES[2][0], percent: 35 }]);
    const tasks = await all<{ id: string }>("SELECT id FROM tasks WHERE project_id=? ORDER BY created_at", [made[0]]);
    const cols = ["done", "done", "doing", "review", "todo"], who = [u, MATES[2][0], MATES[0][0], MATES[1][0], MATES[2][0], u];
    await tx(async (t) => {
      for (const [i, k] of tasks.entries()) await t.run("UPDATE tasks SET col=?, assignee=? WHERE id=?", [cols[i] ?? "todo", who[i] ?? null, k.id]);
      await t.run("INSERT INTO comments (id,project_id,user_id,body,created_at) VALUES (?,?,?,?,?)", [id(), made[0], MATES[2][0], "Spam is gone and all passwords are changed. The old plugin was how they got in.", now - 7200000]);
      await t.run("INSERT INTO comments (id,project_id,user_id,body,created_at) VALUES (?,?,?,?,?)", [id(), made[0], MATES[0][0], "First homepage draft is ready for you to look at.", now - 3600000]);
    });
  }
  return { user: u, personal, team };
}

async function cleanUp(before: number) {
  const old = "SELECT id FROM workspaces WHERE demo=1 AND created_at < ?";
  await tx(async (t) => {
    for (const table of ["tasks", "comments", "shares"]) await t.run(`DELETE FROM ${table} WHERE project_id IN (SELECT id FROM projects WHERE workspace_id IN (${old}))`, [before]);
    await t.run(`DELETE FROM leads WHERE source='own' AND id IN (SELECT lead_id FROM unlocks WHERE workspace_id IN (${old}))`, [before]);
    for (const table of ["projects", "unlocks", "ledger", "members"]) await t.run(`DELETE FROM ${table} WHERE workspace_id IN (${old})`, [before]);
    await t.run("DELETE FROM workspaces WHERE demo=1 AND created_at < ?", [before]);
    await t.run("DELETE FROM users WHERE id LIKE '%-%' AND email LIKE 'demo-%-%@demo.invalid' AND created_at < ? AND id NOT IN (SELECT user_id FROM members)", [before]);
    await t.run("DELETE FROM sessions WHERE expires_at < ? OR user_id NOT IN (SELECT id FROM users)", [Date.now()]);
  });
}
