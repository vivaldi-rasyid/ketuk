import { notFound } from "next/navigation";
import { TRADES } from "@/lib/catalog";
import { byShare } from "@/lib/store";
export const metadata = { title: { absolute: "Homepage mock-up" }, robots: { index: false } };
const LOOKS = [["#143d33", "#f2c14e", "#eef4ef"], ["#5a1e3c", "#ffb199", "#fbf0f3"], ["#17335c", "#7fd1c7", "#edf3fa"], ["#3d2b56", "#f7b538", "#f4f0fa"], ["#7a2e12", "#ffd9a0", "#fcf3ea"]];
export default async function Mockup({ params }: { params: Promise<{ share: string }> }) {
  const { share } = await params, d = await byShare(share);
  if (!d) notFound();
  const { lead: l } = d, [main, pop, soft] = LOOKS[[...l.name].reduce((n, c) => n + c.charCodeAt(0), 0) % LOOKS.length], tel = l.phone && `tel:${l.phone.replace(/[^+\d]/g, "")}`;
  return <div className="mock" style={{ "--m": main, "--p": pop, "--s": soft } as React.CSSProperties}>
    <p className="mocknote">An idea by {d.from}. This is not the official website of {l.name}.</p>
    <header><b>{l.name}</b><nav><a href="#services">Services</a><a href="#visit">Visit us</a></nav></header>
    <section className="mhero"><div><h1>{l.name}</h1><p>{l.trade} in {l.city}{l.rating && l.reviews ? `, rated ${l.rating.toFixed(1)} by ${l.reviews.toLocaleString("en-US")} customers` : ""}.</p>{tel && <a className="mbtn" href={tel}>Call {l.phone}</a>}</div><div className="mark" aria-hidden>{l.name[0]}</div></section>
    <section id="services"><h2>What we do</h2><ul>{(TRADES[l.trade] ?? ["Our work", "Advice", "Prices", "Questions"]).map((t) => <li key={t}>{t}<small>Ask us for a price</small></li>)}</ul></section>
    <section id="visit"><h2>Visit us</h2><p>{l.address ?? l.city}</p>{l.phone && <p>{l.phone}</p>}<p>Opening hours: to be added</p></section>
  </div>;
}
