import Link from "next/link";
import { notFound } from "next/navigation";
import { Plate, Tag } from "@/components/ui";
import { plural, slugify } from "@/lib/catalog";
import { browse, facets } from "@/lib/store";
type P = { params: Promise<{ slug: string }> };
const find = async (p: P["params"]) => { const { slug } = await p; return (await facets()).find((c) => slugify(c.city) === slug); };
export async function generateMetadata({ params }: P) { const c = await find(params); return { title: c ? `Leads in ${c.city}` : "City not found" }; }
export default async function CityPage({ params }: P) {
  const c = await find(params); if (!c) notFound();
  const { leads, total } = await browse(null, { city: c.city, country: c.country }, 12);
  return <main className="wrap page"><h1>{c.city}</h1><p className="lede">{plural(total, "business", "businesses")} with a website problem. Names appear once you unlock a lead.</p>
    <ul className="plain">{leads.map((l) => <li key={l.id}><Link href={`/app?lead=${l.id}`}><Plate n={l.score} /><span><b>{l.trade}</b><small>{l.findings[0].text}</small></span><Tag p={l.problem} /></Link></li>)}</ul>
    <p className="acts"><Link className="btn" href={`/app?${new URLSearchParams({ country: c.country, city: c.city })}`}>Browse all in {c.city}</Link><Link href="/leads">Other cities</Link></p>
  </main>;
}
