import Link from "next/link";
import { newProject } from "@/app/actions";
import { Field, Form } from "@/components/forms";
import { requireSession } from "@/lib/auth";
import { day, money } from "@/lib/catalog";
import { all } from "@/lib/db";
export const metadata = { title: "Projects" };
export default async function Projects() {
  const s = await requireSession("/projects");
  const rows = await all<{ id: string; name: string; client: string; fee: number; due: string | null; total: number; done: number; mine: number | null }>("SELECT p.*, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id) AS total, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.col='done') AS done, (SELECT percent FROM shares x WHERE x.project_id=p.id AND x.user_id=?) AS mine FROM projects p WHERE p.workspace_id=? ORDER BY p.created_at DESC", [s.user.id, s.ws.id]);
  return <><header className="head"><div><h1>Projects</h1><p>Work that {s.ws.kind === "team" ? s.ws.name : "you"} won</p></div></header>
    {rows.length ? <ul className="plain projects">{rows.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`}><span><b>{p.name}</b><small>{p.client}{p.due && `, due ${day(Date.parse(p.due))}`}</small></span><span><progress value={p.done} max={p.total || 1} aria-label="Tasks done" /><small>{p.done} of {p.total} tasks done</small></span><span className="right"><b>{money(p.fee)}</b><small>Your part: {money((p.fee * (p.mine ?? 0)) / 100)}</small></span></Link></li>)}</ul> : <p className="none">No projects yet. Open a lead you unlocked and choose “They said yes”, or add a client you already have.</p>}
    <details className="own"><summary>Add a project without a lead</summary><Form action={newProject} submit="Add project"><Field label="Project name" name="name" required maxLength={100} /><Field label="Client" name="client" required maxLength={80} /><Field label="Fee, in dollars" name="fee" type="number" min={0} step={1} defaultValue={0} /><Field label="Due" name="due" type="date" /></Form></details></>;
}
