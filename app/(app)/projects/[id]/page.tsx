import Link from "next/link";
import { notFound } from "next/navigation";
import { addComment, addTask, assignTask, deleteTask, moveTask, saveProject } from "@/app/actions";
import { Assign, Board, Field, Form } from "@/components/forms";
import { Avatar } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { COLUMNS, day, money } from "@/lib/catalog";
import { all, one } from "@/lib/db";
export const metadata = { title: "Project" };
export default async function Project({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, s = await requireSession(`/projects/${id}`);
  const p = await one<{ id: string; name: string; client: string; fee: number; due: string | null; unlock_id: string | null }>("SELECT * FROM projects WHERE id=? AND workspace_id=?", [id, s.ws.id]);
  if (!p) notFound();
  const [tasks, people, comments, lead] = await Promise.all([
    all<{ id: string; title: string; col: string; assignee: string | null }>("SELECT id,title,col,assignee FROM tasks WHERE project_id=? ORDER BY created_at", [id]),
    all<{ id: string; name: string; skill: string; percent: number }>("SELECT u.id,u.name,m.skill,COALESCE(x.percent,0) AS percent FROM members m JOIN users u ON u.id=m.user_id LEFT JOIN shares x ON x.user_id=u.id AND x.project_id=? WHERE m.workspace_id=? ORDER BY m.role='owner' DESC, m.joined_at, u.name", [id, s.ws.id]),
    all<{ id: string; body: string; created_at: number; name: string; user_id: string }>("SELECT c.*,u.name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.project_id=? ORDER BY c.created_at DESC LIMIT 100", [id]),
    p.unlock_id ? one<{ lead_id: string }>("SELECT lead_id FROM unlocks WHERE id=?", [p.unlock_id]) : undefined,
  ]);
  return <><header className="head"><div><h1>{p.name}</h1><p>{p.client}{p.due && `, due ${day(Date.parse(p.due))}`}{lead && <>. <Link href={`/app?lead=${lead.lead_id}`}>See what was broken</Link></>}</p></div></header>
    <Board columns={COLUMNS} move={moveTask} empty="Drop a task here" cards={tasks.map((t) => ({ id: t.id, column: t.col, label: t.title, body: <><p className="title">{t.title}</p><Assign task={t.id} title={t.title} value={t.assignee ?? ""} people={people.map(({ id, name }) => ({ id, name }))} assign={assignTask} remove={deleteTask} /></> }))} />
    <Form action={addTask} submit="Add task" className="form inline" reset quiet><input type="hidden" name="project" value={id} /><Field label="New task" name="title" required maxLength={140} /></Form>
    <div className="two">
      <section><h2>Who gets what</h2><Form action={saveProject} submit="Save split" className="form"><input type="hidden" name="project" value={id} />
        <div className="pair"><Field label="Fee, in dollars" name="fee" type="number" min={0} step={1} defaultValue={p.fee} /><Field label="Due" name="due" type="date" defaultValue={p.due ?? ""} /></div>
        <table className="shares"><thead><tr><th>Person</th><th>Share</th><th>Gets</th></tr></thead><tbody>{people.map((m) => <tr key={m.id}><td><Avatar name={m.name} id={m.id} /> {m.name}{m.skill && <small>{m.skill}</small>}</td><td><input name={`share:${m.id}`} type="number" min={0} max={100} step={1} defaultValue={m.percent} aria-label={`Share for ${m.name} in percent`} /> %</td><td>{money((p.fee * m.percent) / 100)}</td></tr>)}</tbody></table></Form></section>
      <section><h2>Talk</h2><Form action={addComment} submit="Post message" reset quiet><input type="hidden" name="project" value={id} /><div className="field"><label htmlFor="body">Message to the team</label><textarea id="body" name="body" rows={2} required maxLength={1000} /></div></Form>
        <ul className="talk">{comments.map((c) => <li key={c.id}><Avatar name={c.name} id={c.user_id} /><div><b>{c.name}</b> <small>{day(c.created_at)}</small><p>{c.body}</p></div></li>)}{!comments.length && <li className="none">No messages yet.</li>}</ul></section>
    </div></>;
}
