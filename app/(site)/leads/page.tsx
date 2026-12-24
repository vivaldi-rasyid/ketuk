import Link from "next/link";
import { requestCity } from "@/app/actions";
import { Field, Form } from "@/components/forms";
import { plural, slugify } from "@/lib/catalog";
import { facets } from "@/lib/store";
export const metadata = { title: "Leads by city" };
export default async function Cities() {
  const rows = await facets(), by = Map.groupBy(rows, (r) => r.country || "Other");
  return <main className="wrap page"><h1>Leads by city</h1><p className="lede">{plural(rows.reduce((n, r) => n + r.n, 0), "lead")} in {plural(rows.length, "city", "cities")}. Every member can call in every city.</p>
    <div className="cities">{[...by].map(([country, list]) => <section key={country}><h2>{country}</h2><ul>{list.map((c) => <li key={c.city}><Link href={`/leads/${slugify(c.city)}`}>{c.city}</Link><span>{plural(c.n, "lead")}, {c.strong} strong</span></li>)}</ul></section>)}</div>
    <section className="band split"><div><h2>Is your city missing?</h2><p>Tell us where you work. Cities with the most requests come first.</p></div><Form action={requestCity} submit="Request this city" reset><Field label="City and country" name="city" required maxLength={80} /></Form></section>
  </main>;
}
