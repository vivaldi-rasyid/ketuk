import { headers } from "next/headers";
import { createTeam, moveTokens, newInvite, removeMember, saveSkill } from "@/app/actions";
import { Copy, Field, Form } from "@/components/forms";
import { Avatar } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { PLANS, plural } from "@/lib/catalog";
import { all } from "@/lib/db";
import { balance } from "@/lib/store";
export const metadata = { title: "Team" };
export default async function Team() {
  const s = await requireSession("/team"), team = s.ws.kind === "team", h = await headers();
  const people = await all<{ id: string; name: string; role: string; skill: string; leads: number; tasks: number }>("SELECT u.id,u.name,m.role,m.skill,(SELECT COUNT(*) FROM unlocks x WHERE x.workspace_id=m.workspace_id AND x.user_id=u.id) AS leads,(SELECT COUNT(*) FROM tasks t JOIN projects p ON p.id=t.project_id WHERE p.workspace_id=m.workspace_id AND t.assignee=u.id AND t.col<>'done') AS tasks FROM members m JOIN users u ON u.id=m.user_id WHERE m.workspace_id=? ORDER BY m.role='owner' DESC, m.joined_at, u.name", [s.ws.id]);
  const mine = s.workspaces.filter((w) => w.role === "owner"), sums = await Promise.all(mine.map((w) => balance(w.id)));
  const url = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/join/${s.ws.invite}`;
  const make = <Form action={createTeam} submit="Create team"><Field label="Team name" name="name" required maxLength={60} /></Form>;
  return <><header className="head"><div><h1>{team ? s.ws.name : "Work as a team"}</h1><p>{team ? `${people.length} of ${PLANS[s.ws.plan].seats} seats used on the ${PLANS[s.ws.plan].name} plan` : "A team shares leads, projects and tokens. This is your personal workspace, which only you can see."}</p></div></header>
    {team ? <>
      <ul className="plain people">{people.map((m) => <li key={m.id}><Avatar name={m.name} id={m.id} /><span><b>{m.name}</b><small>{[m.role === "owner" ? "Owner" : "Member", m.skill].filter(Boolean).join(", ")}</small></span><span><small>{plural(m.leads, "lead")} unlocked, {plural(m.tasks, "open task")}</small></span>{m.role !== "owner" && (s.owner || m.id === s.user.id) && <form action={removeMember}><input type="hidden" name="user" value={m.id} /><button className="x" aria-label={m.id === s.user.id ? "Leave team" : `Remove ${m.name}`}>{m.id === s.user.id ? "Leave team" : "Remove"}</button></form>}</li>)}</ul>
      <div className="two">
        <section><h2>Invite someone</h2><p>Anyone with this link can join while there are free seats.</p><p className="invite"><code>{url}</code><Copy text={url} label="Copy link" /></p>{s.owner && <form action={newInvite}><button className="link">Make a new link and switch this one off</button></form>}</section>
        <section><h2>What you do here</h2><Form action={saveSkill} submit="Save" quiet><Field label="Your role in projects" name="skill" maxLength={40} defaultValue={people.find((p) => p.id === s.user.id)?.skill} placeholder="Design, sales, code" /></Form></section>
      </div></> : <section className="narrow">{make}</section>}
    <div className="two">
      {mine.length > 1 && <section><h2>Move tokens</h2><Form action={moveTokens} submit="Move tokens" reset><div className="pair"><div className="field"><label htmlFor="from">From</label><select id="from" name="from" defaultValue={mine.find((w) => w.id !== s.ws.id)?.id}>{mine.map((w, i) => <option key={w.id} value={w.id}>{w.name} ({sums[i]})</option>)}</select></div><div className="field"><label htmlFor="to">To</label><select id="to" name="to" defaultValue={s.ws.id}>{s.workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div></div><Field label="How many" name="amount" type="number" min={1} step={1} required /></Form></section>}
      {team && <section><h2>Start another team</h2>{make}</section>}
    </div></>;
}
