import Link from "next/link";
import { moveLead } from "@/app/actions";
import { Board } from "@/components/forms";
import { Plate } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { day, money, plural, STAGES } from "@/lib/catalog";
import { pipeline } from "@/lib/store";
export const metadata = { title: "Pipeline" };
export default async function Pipeline() {
  const s = await requireSession("/pipeline"), rows = await pipeline(s.ws.id), today = new Date().toISOString().slice(0, 10);
  const due = rows.filter((r) => r.follow_up && r.follow_up <= today && !["won", "lost"].includes(r.stage));
  return <><header className="head"><div><h1>Pipeline</h1><p>{rows.length ? due.length ? `${plural(due.length, "lead")} to contact today` : "Nobody to chase today" : "Leads you unlock appear here"}</p></div>{rows.length > 0 ? <a className="btn quiet" href="/api/export" download>Export as CSV</a> : <Link className="btn" href="/app">Browse leads</Link>}</header>
    <Board columns={STAGES} move={moveLead} empty="Drop a lead here" cards={rows.map((r) => ({ id: r.unlock_id, column: r.stage, label: r.name, body: <><Link className="title private" draggable={false} href={`/app?lead=${r.id}`}>{r.name}</Link><p><Plate n={r.score} /> {r.trade}, {r.city}</p>{r.value > 0 && <p><b>{money(r.value)}</b></p>}{r.follow_up && !["won", "lost"].includes(r.stage) && <p className={r.follow_up <= today ? "late" : ""}>Contact {r.follow_up === today ? "today" : day(Date.parse(r.follow_up))}</p>}<p className="small">Unlocked by {r.who}</p></> }))} /></>;
}
