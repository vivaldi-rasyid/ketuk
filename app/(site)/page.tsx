import Link from "next/link";
import { startDemo } from "@/app/actions";
import { Street } from "@/components/street";
import { Coin } from "@/components/ui";
import { LEAD_PROBLEMS, money, PLANS, PROBLEMS } from "@/lib/catalog";

const CREW = [["Raka", "Design", 30], ["Elin", "Copy and photos", 10], ["Tomas", "Development", 35], ["You", "Sales", 25]] as const;
export default function Home() {
  return <main>
    <section className="hero"><div className="wrap">
      <h1>Every street has a website that needs fixing</h1>
      <div><p>Ketuk checks the websites of local businesses and shows you which ones are broken, with proof. You make the call, and your team builds the fix.</p>
        <div className="acts"><Link className="btn" href="/app">Browse leads</Link><Link className="btn quiet" href="/scan">Check a website</Link></div></div>
    </div><Street /></section>

    <section className="band wrap split">
      <div><h2>What’s behind the door</h2><p>A lead only counts when something is visibly wrong, and the owner can check it without you.</p></div>
      <dl className="faults">{LEAD_PROBLEMS.map((p) => <div key={p}><dt>{PROBLEMS[p].label}</dt><dd>{PROBLEMS[p].blurb}</dd></div>)}</dl>
    </section>

    <section className="band tint"><div className="wrap">
      <h2>Win it together, build it together</h2>
      <p className="lede">A won lead becomes a project. The first tasks come from what was broken, and everyone sees their part of the fee before the work starts.</p>
      <div className="crew">
        <div className="job"><h3>New website for Kembang Sore Bakery</h3>
          <ul>{[["Install a valid certificate and force https", "Tomas", true], ["Design the phone layout first", "Raka", true], ["Photograph the counter", "Elin", false], ["Launch and hand over", "You", false]].map(([t, w, d]) => <li key={t as string} className={d ? "done" : ""}><span>{t}</span><b>{w}</b></li>)}</ul></div>
        <div className="job"><h3>Fee: {money(1800)}</h3>
          <div className="splitbar" role="img" aria-label={CREW.map(([n, , p]) => `${n} ${p}%`).join(", ")}>{CREW.map(([n, , p], i) => <span key={n} className={`s${i}`} style={{ flexGrow: p }} />)}</div>
          <table><tbody>{CREW.map(([n, w, p], i) => <tr key={n}><td><i className={`dot s${i}`} />{n}</td><td>{w}</td><td>{p}%</td><td>{money(18 * p)}</td></tr>)}</tbody></table></div>
      </div>
    </div></section>

    <section className="band wrap split">
      <div><h2>One token opens one door</h2><p>Browsing is free. A token shows the name, phone number and website, and keeps the lead yours for a while. Tokens you don’t use stay with you while your plan runs.</p><Link href="/pricing">Compare plans</Link></div>
      <table className="rates"><thead><tr><th>Plan</th><th>Tokens a month</th><th>Per lead</th><th>Price</th></tr></thead>
        <tbody>{(["starter", "pro", "studio"] as const).map((k) => { const p = PLANS[k]; return <tr key={k}><th>{p.name}</th><td><Coin /> {p.tokens}</td><td>${(p.price / p.tokens).toFixed(2)}</td><td><b>{money(p.price)}</b></td></tr>; })}</tbody></table>
    </section>

    <section className="close"><div className="wrap"><h2>Look around with a team that’s already busy</h2><p>The demo opens a studio with leads, two projects and 190-odd tokens. No account needed.</p><form action={startDemo}><button className="btn brass">Try the demo</button></form></div></section>
  </main>;
}
