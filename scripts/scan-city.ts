/** Finds real businesses on OpenStreetMap, checks their websites, and stores the broken ones as leads.
 *  node scripts/scan-city.ts Bandung --country Indonesia --limit 30 [--dry] */
import { parseArgs } from "node:util";
import { mainFinding, PROBLEMS } from "../lib/catalog.ts";
import { scan } from "../lib/scanner.ts";

const { positionals, values } = parseArgs({ allowPositionals: true, options: { country: { type: "string", default: "" }, limit: { type: "string", default: "30" }, dry: { type: "boolean", default: false } } });
const city = positionals[0], limit = Math.min(200, Math.max(1, Number(values.limit) || 30));
if (!city || !/^[\p{L}\p{M}' .-]+$/u.test(city)) { console.error("Usage: npm run scan:city -- Bandung --country Indonesia --limit 30 [--dry]"); process.exit(1); }

const TRADE: Record<string, string> = { bakery: "Bakery", cafe: "Cafe", restaurant: "Restaurant", hairdresser: "Hair salon", dentist: "Dentist", plumber: "Plumber", electrician: "Electrician", roofer: "Roofer", car_repair: "Auto repair", laundry: "Laundry", pet_grooming: "Pet groomer" };
const keys = Object.keys(TRADE).join("|");
const query = `[out:json][timeout:20];area["name"="${city}"]["boundary"="administrative"]->.a;(${["shop", "amenity", "craft"].flatMap((k) => ["website", "contact:website"].map((w) => `nwr["${k}"~"^(${keys})$"]["${w}"](area.a);`)).join("")});out tags ${limit * 3};`;
type Element = { type: string; id: number; tags: Record<string, string> };

let elements: Element[] | undefined;
for (const host of ["https://overpass-api.de", "https://overpass.kumi.systems"]) {
  try {
    const r = await fetch(`${host}/api/interpreter`, { method: "POST", headers: { "user-agent": "KetukSiteCheck/1.0" }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(22000) });
    if (r.ok) { elements = ((await r.json()) as { elements: Element[] }).elements; break; }
    console.log(`${host} answered ${r.status}, trying the next server`);
  } catch { console.log(`${host} did not answer, trying the next server`); }
}
if (!elements) { console.error("No OpenStreetMap server answered. Try again later."); process.exit(1); }

const seen = new Set<string>();
const list = elements.filter(({ tags: t }) => {
  // Branches of a chain can't buy a website, and one site needs only one check.
  const w = t.website ?? t["contact:website"];
  return t.name && !t.brand && !t["brand:wikidata"] && !seen.has(w) && seen.add(w);
}).slice(0, limit);
console.log(`Checking ${list.length} websites in ${city}`);

const { run } = values.dry ? { run: null } : await import("../lib/db.ts");
let saved = 0, unclear = 0;
const queue = [...list];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let e = queue.shift(); e; e = queue.shift()) {
    const t = e.tags, web = t.website ?? t["contact:website"];
    try {
      const r = await scan(web);
      if (r.status === "unclear") { unclear++; continue; }
      // A missing description or a slow answer alone is no reason to call anyone.
      const findings = r.findings, top = findings.length ? mainFinding(findings) : null;
      if (!top || ["slow", "search"].includes(top.kind)) continue;
      const trade = TRADE[t.shop] ?? TRADE[t.amenity] ?? TRADE[t.craft];
      saved++;
      console.log(`${String(r.score).padStart(3)}  ${PROBLEMS[top.kind].label.padEnd(12)} ${trade}`);
      await run?.(`INSERT INTO leads (id,name,trade,city,country,address,phone,email,website,score,problem,findings,checked_at,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'scan')
        ON CONFLICT(id) DO UPDATE SET score=excluded.score, problem=excluded.problem, findings=excluded.findings, checked_at=excluded.checked_at`,
        [`osm-${e.type}-${e.id}`, t.name, trade, city, values.country, [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ") || null, t.phone ?? t["contact:phone"] ?? null, t.email ?? t["contact:email"] ?? null, r.url, r.score, top.kind, JSON.stringify(findings), Date.now()]);
    } catch { unclear++; }
  }
}));
console.log(`${saved} of ${list.length} have a problem, ${unclear} could not be judged.${values.dry ? " Nothing was saved." : ""}`);
process.exit(0);
