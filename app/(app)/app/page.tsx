import Link from "next/link";
import { newProject, saveLead, unlock } from "@/app/actions";
import { AutoForm, BlurToggle, Copy, Field, Form, Openers } from "@/components/forms";
import { Coin, Plate, Tag } from "@/components/ui";
import { headers } from "next/headers";
import { getSession, type Session } from "@/lib/auth";
import { day, LEAD_PROBLEMS, plural, PROBLEMS, STAGES } from "@/lib/catalog";
import { one } from "@/lib/db";
import { openers, rule } from "@/lib/outreach";
import { balance, browse, facets, getLead, tradeList } from "@/lib/store";

export const metadata = { title: "Leads" };
type Q = Record<string, string | string[] | undefined>;
export default async function Leads({ searchParams }: { searchParams: Promise<Q> }) {
  const raw = await searchParams, q = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const s = await getSession(), ws = s?.ws.id ?? null;
  const [places, trades] = await Promise.all([facets(), tradeList()]);
  const countries = [...new Set(places.map((p) => p.country))];
  const cities = places.filter((p) => !q.country || p.country === q.country);
  // Changing the country can leave a city from the old one behind.
  const city = cities.some((c) => c.city === q.city) ? q.city : undefined;
  const limit = Math.min(400, Math.max(40, Number(q.show) || 40));
  const { leads, total } = await browse(ws, { country: q.country, city, trade: q.trade, problem: q.problem, strong: q.strong === "on" }, limit);
  const at = q.lead ?? leads[0]?.id;
  const link = (extra: Record<string, string>) => { const p = new URLSearchParams(q); for (const [k, v] of Object.entries(extra)) p.set(k, v); return `/app?${p}`; };
  return <>
    <h1 className="sr">Leads</h1>
    <div className="filterbar"><AutoForm action="/app" className="filters" key={`${q.country}|${city}|${q.trade}|${q.problem}|${q.strong}`}>
      <select name="country" aria-label="Country" defaultValue={q.country ?? ""}><option value="">All countries</option>{countries.map((c) => <option key={c}>{c}</option>)}</select>
      <select name="city" aria-label="City" defaultValue={city ?? ""}><option value="">All cities</option>{cities.map((c) => <option key={c.country + c.city}>{c.city}</option>)}</select>
      <select name="trade" aria-label="Trade" defaultValue={q.trade ?? ""}><option value="">All trades</option>{trades.map((t) => <option key={t}>{t}</option>)}</select>
      <select name="problem" aria-label="Problem" defaultValue={q.problem ?? ""}><option value="">Any problem</option>{LEAD_PROBLEMS.map((p) => <option key={p} value={p}>{PROBLEMS[p].label}</option>)}</select>
      <label className="check"><input type="checkbox" name="strong" defaultChecked={q.strong === "on"} /> Strong reasons only</label>
    </AutoForm><BlurToggle /></div>
    <div className={q.lead ? "panes picked" : "panes"}>
      <section className="list" aria-label="Leads">
        <header><h2>{plural(total, "lead")}</h2><p>Best chances first</p></header>
        {leads.length ? <ul>{leads.map((l) => <li key={l.id}><Link href={link({ lead: l.id })} scroll={false} aria-current={l.id === at ? "true" : undefined}>
          <Plate n={l.score} /><span><b className={l.name ? "private" : ""}>{l.name ?? `${l.trade} in ${l.city}`}</b><small>{l.name ? `${l.trade} in ${l.city}, unlocked` : plural(l.reviews ?? 0, "review")}</small><Tag p={l.problem} /></span></Link></li>)}
          {total > limit && <li className="more"><Link href={link({ show: String(limit + 40) })} scroll={false}>Show 40 more</Link></li>}</ul>
          : <p className="none">No leads match these filters. <Link href="/app">Clear filters</Link></p>}
      </section>
      <section className="detail" aria-label="Selected lead">{at ? <Detail id={at} s={s} back={(() => { const p = new URLSearchParams(q); p.delete("lead"); return `/app?${p}`; })()} /> : <p className="none">Pick a lead to see what’s wrong.</p>}</section>
    </div>
  </>;
}

async function Detail({ id, s, back }: { id: string; s: Session | null; back: string }) {
  const d = await getLead(s?.ws.id ?? null, id);
  if (!d) return <p className="none">This lead is no longer available. <Link href="/app">Back to all leads</Link></p>;
  const { preview: l, full, unlock: u } = d;
  const project = u && await one<{ id: string }>("SELECT id FROM projects WHERE unlock_id=?", [u.id]);
  const h = await headers(), base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return <article key={l.id}>
    <Link className="back" href={back}>All leads</Link>
    <header className="lead"><div><h2 className={full ? "private" : ""}>{full?.name ?? `${l.trade} in ${l.city}`}</h2><p>{full ? `${l.trade} in ${[l.city, l.country].filter(Boolean).join(", ")}` : l.country}{l.rating && `. Rated ${l.rating.toFixed(1)} in ${plural(l.reviews ?? 0, "review")}`}</p></div><Plate n={l.score} big /></header>
    {full && u ? <dl className="contact private">
      <div><dt>Phone</dt><dd>{full.phone ? <a href={`tel:${full.phone.replace(/[^+\d]/g, "")}`}>{full.phone}</a> : "Not listed"}</dd></div>
      <div><dt>Website</dt><dd>{full.website ? <a href={full.website} target="_blank" rel="noopener noreferrer nofollow">{full.website.replace(/^https?:\/\/|\/$/g, "")}</a> : "None"}</dd></div>
      <div><dt>Email</dt><dd>{full.email ?? "Not published"}</dd></div><div><dt>Address</dt><dd>{full.address ?? l.city}</dd></div>
    </dl> : <div className="gate"><div><b>Unlock the name{l.hasPhone && ", phone number"}{l.hasEmail && ", email"} and website</b><p>{s ? "Your whole workspace gets access, and the lead is hidden from others while your lock runs." : "Create a free account and your first five leads are on us."}</p></div>
      {s ? (await balance(s.ws.id)) > 0 ? <Form action={unlock} submit="Unlock for 1 token"><input type="hidden" name="lead" value={l.id} /></Form> : <Link className="btn" href="/settings"><Coin /> Get tokens</Link> : <Link className="btn" href={`/login?next=${encodeURIComponent(`/app?lead=${l.id}`)}`}>Create account</Link>}</div>}

    <section><h3>What’s wrong</h3><p className="why">{PROBLEMS[l.problem].sign}</p>
      <ul className="finds">{l.findings.map((f) => <li key={f.text} className={PROBLEMS[f.kind].strong ? "strong" : ""}><b>{f.text}</b><span>{f.proof}</span></li>)}</ul>
      <p className="small">{l.source === "demo" ? "Invented example, dated" : "Checked"} {day(l.checked_at)}{l.source === "scan" && <>. Business details © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></>}{u && u.locked_until > Date.now() && `. Yours alone until ${day(u.locked_until)}`}</p></section>
    {full && u && <>
      <section><h3>Follow up</h3><Form action={saveLead} submit="Save" className="form grid" key={u.stage + u.value + u.follow_up}>
        <input type="hidden" name="unlock" value={u.id} />
        <div className="field"><label htmlFor="stage">Stage</label><select id="stage" name="stage" defaultValue={u.stage}>{STAGES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
        <Field label="Next contact" name="follow_up" type="date" defaultValue={u.follow_up ?? ""} /><Field label="Worth, in dollars" name="value" type="number" min={0} step={1} defaultValue={u.value} />
        <div className="field full"><label htmlFor="note">Note</label><textarea id="note" name="note" rows={3} maxLength={2000} defaultValue={u.note} /></div></Form></section>
      <section><h3>First contact</h3><p>{rule(l.country)}</p><div className="private"><Openers items={openers(full, s!.user.name, `${base}/r/${u.share}`)} /></div></section>
      <section><h3>Show, don’t tell</h3><div className="shows">
        <div><b>Report for the owner</b><p>What’s wrong, why it matters and how to check it.</p><a href={`/r/${u.share}`} target="_blank">Open report</a><Copy text={`${base}/r/${u.share}`} label="Copy link" /></div>
        <div><b>New homepage mock-up</b><p>A first draft made from their own details.</p><a href={`/r/${u.share}/mockup`} target="_blank">Open mock-up</a><Copy text={`${base}/r/${u.share}/mockup`} label="Copy link" /></div></div></section>
      <section><h3>Project</h3>{project ? <p><Link href={`/projects/${project.id}`}>Open the project for this client</Link></p> : <details className="own"><summary>They said yes, start a project</summary><Form action={newProject} submit="Start project"><input type="hidden" name="unlock" value={u.id} /><input type="hidden" name="client" value={full.name} /><Field label="Project name" name="name" defaultValue={`New website for ${full.name}`} required maxLength={100} /><Field label="Fee, in dollars" name="fee" type="number" min={0} step={1} defaultValue={u.value} /><Field label="Due" name="due" type="date" /></Form></details>}</section>
    </>}
  </article>;
}
