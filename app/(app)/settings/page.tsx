import { saveName, setCancelled } from "@/app/actions";
import { Field, Form } from "@/components/forms";
import { Packs, Plans } from "@/components/plans";
import { Coin } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { day, PLANS, plural } from "@/lib/catalog";
import { all } from "@/lib/db";
import { balance } from "@/lib/store";
export const metadata = { title: "Settings" };
export default async function Settings({ searchParams }: { searchParams: Promise<{ bought?: string }> }) {
  const s = await requireSession("/settings"), n = await balance(s.ws.id), w = s.ws;
  const log = await all<{ id: number; delta: number; reason: string; created_at: number; name: string | null }>("SELECT l.*,u.name FROM ledger l LEFT JOIN users u ON u.id=l.user_id WHERE l.workspace_id=? ORDER BY l.id DESC LIMIT 30", [w.id]);
  return <><header className="head"><div><h1>Settings</h1><p>{w.kind === "team" ? w.name : "Your personal workspace"}</p></div></header>
    {(await searchParams).bought && <p className="notice" role="status">Done. The tokens are in this workspace.</p>}
    <section><h2 className="tokenline"><Coin /> {plural(n, "token")}</h2><p>{PLANS[w.plan].name} plan{w.renews_at && (w.cancelled ? `, ends on ${day(w.renews_at)}. Your tokens stay.` : `, next ${PLANS[w.plan].tokens} tokens on ${day(w.renews_at)}`)}</p>
      {w.plan !== "free" && s.owner && <form action={setCancelled}><input type="hidden" name="cancel" value={w.cancelled ? "0" : "1"} /><button className="link">{w.cancelled ? "Keep my plan" : "Cancel plan"}</button></form>}
      {s.owner ? <><Plans current={w.plan} /><Packs /></> : <p>Only the owner of {w.name} can change the plan or buy tokens.</p>}</section>
    <div className="two"><section><h2>Token history</h2><table className="log"><tbody>{log.map((l) => <tr key={l.id}><td>{day(l.created_at)}</td><td className={l.reason.startsWith("Unlocked") ? "private" : ""}>{l.reason}</td><td>{l.name}</td><td className={l.delta > 0 ? "plus" : ""}>{l.delta > 0 ? `+${l.delta}` : `−${-l.delta}`}</td></tr>)}</tbody></table>{!log.length && <p>Nothing yet. You can move tokens here from the Team page.</p>}</section>
      <section><h2>Your name</h2><Form action={saveName} submit="Save" quiet><Field label="Shown to your team and in messages" name="name" defaultValue={s.user.name} required maxLength={60} /></Form></section></div></>;
}
