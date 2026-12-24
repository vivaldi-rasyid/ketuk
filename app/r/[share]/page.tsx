import { notFound } from "next/navigation";
import { optOut } from "@/app/actions";
import { Logo } from "@/components/ui";
import { day, PROBLEMS } from "@/lib/catalog";
import { byShare } from "@/lib/store";
export const metadata = { title: { absolute: "Website report" }, robots: { index: false } };
export default async function Report({ params, searchParams }: { params: Promise<{ share: string }>; searchParams: Promise<{ removed?: string }> }) {
  const { share } = await params, d = await byShare(share);
  if (!d) notFound();
  const { lead: l } = d;
  if ((await searchParams).removed) return <main className="lone"><h1>{d.demo ? "This is where the business would be removed" : `${l.name} has been removed`}</h1><p>{d.demo ? "This report comes from a demo, so nothing changed." : "It no longer shows up when members browse for leads."}</p></main>;
  return <main className="owner">
    <header>{d.whiteLabel ? <b>{d.from}</b> : <Logo />}<p>Prepared by {d.from}, {day(l.checked_at)}</p></header>
    <h1>What we found on the {l.name} website</h1>
    <p className="lede">Each problem comes with a way to check it yourself.</p>
    <ol>{l.findings.map((f) => <li key={f.text}><h2>{f.text}</h2><p>{PROBLEMS[f.kind].sign}</p><p className="how"><b>Check it:</b> {f.proof}</p></li>)}</ol>
    <a className="btn" href={`/r/${share}/mockup`}>See an idea for a new homepage</a>
    <form action={optOut}><input type="hidden" name="share" value={share} /><p>Is this your business, and would you rather not be listed?</p><button className="link">Remove my business</button></form>
  </main>;
}
