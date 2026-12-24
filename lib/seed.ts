import { found, mainFinding, PROBLEMS, scoreFindings, slugify, TRADES, type Finding, type Problem } from "./catalog.ts";

/** Every business below is invented. Websites use the reserved .example domain and
 *  phone numbers come from ranges set aside for fiction, or are all zeros. */
type City = { city: string; country: string; pool: "id" | "en" | "nl" | "de"; street: string; phone: (n: string) => string };
const zero = (prefix: string) => (n: string) => `${prefix} 0000 0${n}`;
export const CITIES: City[] = [
  { city: "Jakarta", country: "Indonesia", pool: "id", street: "Jl. Contoh Raya", phone: zero("+62 21") },
  { city: "Bandung", country: "Indonesia", pool: "id", street: "Jl. Contoh Asri", phone: zero("+62 22") },
  { city: "Surabaya", country: "Indonesia", pool: "id", street: "Jl. Contoh Indah", phone: zero("+62 31") },
  { city: "Yogyakarta", country: "Indonesia", pool: "id", street: "Jl. Contoh Lama", phone: zero("+62 274") },
  { city: "Denpasar", country: "Indonesia", pool: "id", street: "Jl. Contoh Pantai", phone: zero("+62 361") },
  { city: "Sydney", country: "Australia", pool: "en", street: "Example Street", phone: (n) => `+61 2 5550 0${n}` },
  { city: "Melbourne", country: "Australia", pool: "en", street: "Example Lane", phone: (n) => `+61 3 5550 0${n}` },
  { city: "London", country: "United Kingdom", pool: "en", street: "Example Road", phone: (n) => `+44 20 7946 0${n}` },
  { city: "Leeds", country: "United Kingdom", pool: "en", street: "Example Row", phone: (n) => `+44 113 496 0${n}` },
  { city: "Glasgow", country: "United Kingdom", pool: "en", street: "Example Terrace", phone: (n) => `+44 141 496 0${n}` },
  { city: "Houston", country: "United States", pool: "en", street: "Example Avenue", phone: (n) => `+1 713 555 01${n.slice(1)}` },
  { city: "Chicago", country: "United States", pool: "en", street: "Example Boulevard", phone: (n) => `+1 312 555 01${n.slice(1)}` },
  { city: "Toronto", country: "Canada", pool: "en", street: "Example Crescent", phone: (n) => `+1 416 555 01${n.slice(1)}` },
  { city: "Amsterdam", country: "Netherlands", pool: "nl", street: "Voorbeeldstraat", phone: zero("+31 20") },
  { city: "Rotterdam", country: "Netherlands", pool: "nl", street: "Voorbeeldkade", phone: zero("+31 10") },
  { city: "Berlin", country: "Germany", pool: "de", street: "Beispielstraße", phone: zero("+49 30") },
];
const NAMES = {
  id: ["Sinar Pagi", "Melati Putih", "Pak Darmo", "Tiga Saudara", "Bu Wening", "Kembang Sore", "Rukun Jaya", "Teras Timur", "Langit Biru", "Mas Bagyo", "Daun Muda", "Harapan Kita"],
  en: ["Harbour Lane", "Old Mill", "Finch & Daughters", "Northside", "Copper Kettle", "Three Oaks", "Marlow’s", "Station Road", "Bright & Sons", "Little Anchor", "Hollis", "Redbrick"],
  nl: ["De Gouden Klok", "Van Dalen", "Het Hoekje", "Jansen & Zoon", "De Kade", "Bij Mies", "Vermeulen", "De Drie Linden", "Zonneveld", "Het Anker"],
  de: ["Zum Lindenhof", "Krüger", "Am Eck", "Vogel & Söhne", "Morgenrot", "Hartmann", "Altbau", "Zwei Brüder", "Sonnenallee Nord", "Bergmann"],
};
export type SeedLead = {
  id: string; name: string; trade: string; city: string; country: string; address: string; phone: string; email: string | null; website: string;
  rating: number; reviews: number; score: number; problem: Problem; findings: Finding[]; daysAgo: number;
};

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedLeads(): SeedLead[] {
  const r = random(20261224);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const main: (() => Finding)[] = [
    () => found.spamPage(pick(["slot gacor", "online casino", "judi bola"])), () => found.spamMap(12 + Math.floor(r() * 400)),
    found.noDomain, found.parked, () => found.status(pick([500, 502, 503, 404])), found.unreachable,
    found.badCert, found.badCert, found.noHttps, found.comingSoon, found.blank,
    () => found.socialOnly(pick(["facebook.com", "instagram.com"])), found.noViewport, found.noViewport, found.noViewport,
    () => found.oldFooter(2012 + Math.floor(r() * 8)), () => found.oldFooter(2012 + Math.floor(r() * 8)),
  ];
  const out: SeedLead[] = [];
  const trades = Object.keys(TRADES);
  for (const c of CITIES) {
    const names = [...NAMES[c.pool]].sort(() => r() - 0.5);
    const count = 11 + Math.floor(r() * 7);
    for (let i = 0; i < count; i++) {
      const trade = trades[(i + Math.floor(r() * 3)) % trades.length];
      const name = `${names[i % names.length]} ${trade}`;
      if (out.some((l) => l.city === c.city && l.name === name)) continue;
      const first = pick(main)();
      const findings = [first];
      // A site that does not load can’t show its footer or layout, so those only support live pages.
      if (!["domain", "offline", "social"].includes(first.kind)) {
        if (first.kind !== "mobile" && r() < 0.4) findings.push(found.noViewport());
        if (first.kind !== "outdated" && r() < 0.5) findings.push(found.oldFooter(2012 + Math.floor(r() * 8)));
        if (r() < 0.35) findings.push(found.slow(4 + r() * 5));
        if (r() < 0.5) findings.push(found.noDescription());
      }
      const reviews = Math.floor(5 + r() ** 3 * 900);
      const host = `${slugify(name)}.example`;
      out.push({
        id: `demo-${slugify(c.city)}-${slugify(name)}`, name, trade, city: c.city, country: c.country,
        address: `${c.street} ${1 + Math.floor(r() * 180)}, ${c.city}`,
        phone: c.phone(String(100 + Math.floor(r() * 900))), email: r() < 0.6 ? `hello@${host}` : null, website: `https://${host}`,
        rating: Math.round((3.6 + r() * 1.4) * 10) / 10, reviews, score: scoreFindings(findings, reviews),
        problem: mainFinding(findings).kind, findings, daysAgo: Math.floor(r() * 14),
      });
    }
  }
  return out;
}
export const isStrong = (p: Problem) => PROBLEMS[p].strong;
