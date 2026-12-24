import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { money, plural, STAGES } from "@/lib/catalog";
import { all, one } from "@/lib/db";
import { pipeline } from "@/lib/store";
export const metadata = { title: "Results" };
export default async function Results() {
  const s = await requireSession("/results"), rows = await pipeline(s.ws.id);
  const spent = await one<{ n: number }>("SELECT COALESCE(-SUM(delta),0) AS n FROM ledger WHERE workspace_id=? AND reason LIKE 'Unlocked %'", [s.ws.id]);
  const people = await all<{ name: string; n: number; total: number }>("SELECT u.name, COUNT(*) AS n, SUM(p.fee*x.percent/100.0) AS total FROM shares x JOIN projects p ON p.id=x.project_id JOIN users u ON u.id=x.user_id WHERE p.workspace_id=? GROUP BY u.id ORDER BY total DESC", [s.ws.id]);
  const won = rows.filter((r) => r.stage === "won"), contacted = rows.filter((r) => r.stage !== "new"), open = rows.filter((r) => !["won", "lost"].includes(r.stage));
  const sum = (l: typeof rows) => l.reduce((n, r) => n + r.value, 0), most = Math.max(1, ...STAGES.map((x) => rows.filter((r) => r.stage === x.id).length));
  return <><header className="head"><div><h1>Results</h1><p>{rows.length ? `${plural(Number(spent!.n), "token")} spent, ${money(sum(won))} won and ${money(sum(open))} still open` : "Numbers appear once you unlock leads"}</p></div></header>
    {rows.length ? <div className="two"><section><h2>Where your leads are</h2><table className="bars"><tbody>{STAGES.map((x) => { const n = rows.filter((r) => r.stage === x.id).length; return <tr key={x.id}><th scope="row">{x.label}</th><td><span className={x.id === "won" ? "bar won" : "bar"} style={{ width: `${(n / most) * 100}%` }} /></td><td>{n}</td></tr>; })}</tbody></table>
      <p>{contacted.length ? `${won.length} of the ${plural(contacted.length, "lead")} you contacted said yes.` : "Contact your first lead to see how many say yes."}</p></section>
      <section><h2>Earned per person</h2>{people.length ? <table className="shares"><thead><tr><th>Person</th><th>Projects</th><th>Share of fees</th></tr></thead><tbody>{people.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.n}</td><td>{money(p.total)}</td></tr>)}</tbody></table> : <p>Start a project to see how its fee is split.</p>}</section></div> : <Link className="btn" href="/app">Browse leads</Link>}</>;
}
