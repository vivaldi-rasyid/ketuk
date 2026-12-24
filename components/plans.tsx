import Link from "next/link";
import { money, PACKS, PLANS, plural, type PlanId } from "@/lib/catalog";
import { Coin } from "./ui";
export function Plans({ current }: { current?: PlanId }) {
  const ids = Object.keys(PLANS) as PlanId[];
  const row = (h: string, f: (k: PlanId) => React.ReactNode) => <tr><th scope="row">{h}</th>{ids.map((k) => <td key={k}>{f(k)}</td>)}</tr>;
  return <div className="scroll"><table className="plans"><thead><tr><td />{ids.map((k) => <th key={k} scope="col"><b>{PLANS[k].name}</b><span className="price">{money(PLANS[k].price)}{k !== "free" && <small> a month</small>}</span><small>{PLANS[k].who}</small></th>)}</tr></thead>
    <tbody>{row("Tokens", (k) => <><Coin /> {PLANS[k].tokens} {k === "free" ? "once" : "a month"}</>)}{row("Price per lead", (k) => (k === "free" ? "Free" : `$${(PLANS[k].price / PLANS[k].tokens).toFixed(2)}`))}{row("Lead stays yours", (k) => plural(PLANS[k].lockDays, "day"))}{row("People in a team", (k) => PLANS[k].seats)}{row("Reports without our name", (k) => (PLANS[k].whiteLabel ? "Yes" : "No"))}
      <tr><td />{ids.map((k) => <td key={k}>{k === "free" ? (current ? "" : <Link className="btn quiet small" href="/login">Create account</Link>) : k === current ? <b>Your plan</b> : <Link className="btn small" href={`/checkout/${k}`}>Choose {PLANS[k].name}</Link>}</td>)}</tr></tbody></table></div>;
}
export const Packs = () => <p className="packs">Need a few more?{Object.entries(PACKS).map(([k, p]) => <Link key={k} href={`/checkout/${k}`}><Coin /> {p.name} for {money(p.price)}</Link>)}</p>;
