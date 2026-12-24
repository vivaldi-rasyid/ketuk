export const PROBLEMS = {
  hacked: { label: "Hacked", base: 88, strong: true, blurb: "Gambling or pharma spam on the page, usually without the owner knowing.", sign: "Their visitors, and Google, see somebody else’s adverts." },
  domain: { label: "Domain lost", base: 78, strong: true, blurb: "The address expired, is parked, or is up for sale.", sign: "Anyone who types their address finds nothing, or finds a sales page." },
  offline: { label: "Offline", base: 74, strong: true, blurb: "The page doesn’t load, or answers with a server error.", sign: "Customers who look them up hit an error and move on." },
  insecure: { label: "Not secure", base: 66, strong: true, blurb: "The certificate expired, or there never was one.", sign: "Browsers put a warning between the customer and the shop." },
  empty: { label: "Empty", base: 58, strong: true, blurb: "A coming-soon page that never came.", sign: "There is an address, but nothing behind it to read." },
  social: { label: "Social only", base: 50, strong: false, blurb: "Their website is a Facebook page or a booking link.", sign: "They depend on a page they don’t own." },
  mobile: { label: "Not mobile", base: 46, strong: false, blurb: "Built before phones, so the text is tiny and the page scrolls sideways.", sign: "Most local searches happen on a phone, where this page is hard to use." },
  outdated: { label: "Outdated", base: 32, strong: false, blurb: "Old software and a footer stuck years in the past.", sign: "It makes an open business look closed." },
  slow: { label: "Slow", base: 24, strong: false, blurb: "The page takes many seconds to appear.", sign: "People leave before it finishes loading." },
  search: { label: "Poor search listing", base: 14, strong: false, blurb: "No page title or description for search engines.", sign: "Search results show a random line of text instead of a reason to click." },
} as const;

export type Problem = keyof typeof PROBLEMS;
export type Finding = { kind: Problem; text: string; proof: string };
/** Problems a lead can be filed under. The last two only ever support another problem. */
export const LEAD_PROBLEMS = (Object.keys(PROBLEMS) as Problem[]).slice(0, 8);

export const found = {
  spamPage: (word: string): Finding => ({ kind: "hacked", text: `The homepage contains spam text (“${word}”).`, proof: "Open the homepage and search the page for that word." }),
  spamMap: (n: number): Finding => ({ kind: "hacked", text: `The sitemap lists ${n} spam ${n === 1 ? "page" : "pages"}.`, proof: "Open /sitemap.xml on their domain and read the addresses." }),
  noDomain: (): Finding => ({ kind: "domain", text: "The domain no longer points to a website.", proof: "Type the address into any browser." }),
  parked: (): Finding => ({ kind: "domain", text: "The domain is parked or for sale.", proof: "Open the address. It shows a sales page, not the business." }),
  status: (code: number): Finding => ({ kind: "offline", text: `The homepage answers with error ${code}.`, proof: "Open the homepage. The error is the first thing you see." }),
  unreachable: (): Finding => ({ kind: "offline", text: "The server does not answer.", proof: "Open the homepage and wait." }),
  badCert: (): Finding => ({ kind: "insecure", text: "The security certificate is expired or invalid.", proof: "Open the site with https. The browser shows a full-page warning." }),
  noHttps: (): Finding => ({ kind: "insecure", text: "The site only works without https.", proof: "Look at the address bar. It says “Not secure”." }),
  comingSoon: (): Finding => ({ kind: "empty", text: "The homepage is an “under construction” page.", proof: "Open the homepage. There is nothing else on it." }),
  blank: (): Finding => ({ kind: "empty", text: "The homepage has almost no text on it.", proof: "Open the homepage and scroll." }),
  socialOnly: (host: string): Finding => ({ kind: "social", text: `The website address leads to ${host}.`, proof: "Click the website button on their business listing." }),
  noViewport: (): Finding => ({ kind: "mobile", text: "The page has no phone layout.", proof: "Open it on a phone. You have to zoom in to read it." }),
  oldFooter: (year: number): Finding => ({ kind: "outdated", text: `The footer still says © ${year}.`, proof: "Scroll to the bottom of the homepage." }),
  slow: (s: number): Finding => ({ kind: "slow", text: `The homepage took ${s.toFixed(1)} seconds to answer.`, proof: "Run the address through any page speed test." }),
  noDescription: (): Finding => ({ kind: "search", text: "There is no description for search engines.", proof: "Search for the business name and read the line under the link." }),
  noTitle: (): Finding => ({ kind: "search", text: "The page has no title.", proof: "Look at the browser tab. It shows the address only." }),
};

export function scoreFindings(findings: Finding[], reviews = 0): number {
  if (!findings.length) return 0;
  const top = Math.max(...findings.map((f) => PROBLEMS[f.kind].base));
  const extra = Math.min(6, (findings.length - 1) * 2);
  return Math.min(100, Math.round(top + extra + Math.min(6, Math.log10(reviews + 1) * 2)));
}
export const mainFinding = (f: Finding[]) => [...f].sort((a, b) => PROBLEMS[b.kind].base - PROBLEMS[a.kind].base)[0];

export const PLANS = {
  free: { name: "Free", price: 0, tokens: 5, lockDays: 7, seats: 2, whiteLabel: false, who: "To see if the leads are any good." },
  starter: { name: "Starter", price: 7, tokens: 75, lockDays: 14, seats: 3, whiteLabel: false, who: "For one person making a few calls a week." },
  pro: { name: "Pro", price: 15, tokens: 200, lockDays: 30, seats: 6, whiteLabel: false, who: "For a small team that sells every week." },
  studio: { name: "Studio", price: 29, tokens: 600, lockDays: 60, seats: 20, whiteLabel: true, who: "For an agency that sends reports under its own name." },
} as const;
export type PlanId = keyof typeof PLANS;
export const PACKS = {
  pack25: { name: "25 tokens", price: 3, tokens: 25 },
  pack100: { name: "100 tokens", price: 10, tokens: 100 },
} as const;
export type PackId = keyof typeof PACKS;
/** A lead is never sold to more workspaces than this. */
export const MAX_SALES = 3;

export const STAGES = [
  { id: "new", label: "New" }, { id: "contacted", label: "Contacted" }, { id: "interested", label: "Interested" },
  { id: "proposal", label: "Proposal sent" }, { id: "won", label: "Won" }, { id: "lost", label: "Lost" },
] as const;
export const COLUMNS = [
  { id: "todo", label: "To do" }, { id: "doing", label: "In progress" }, { id: "review", label: "In review" }, { id: "done", label: "Done" },
] as const;

export const TRADES: Record<string, string[]> = {
  "Bakery": ["Bread and pastries", "Birthday cakes", "Catering trays", "Order ahead"],
  "Cafe": ["Breakfast", "Coffee and tea", "Lunch", "Private events"],
  "Restaurant": ["Menu", "Reservations", "Takeaway", "Group dinners"],
  "Barber": ["Haircut", "Beard trim", "Kids' cut", "Hot towel shave"],
  "Hair salon": ["Cut and style", "Colour", "Treatments", "Bridal hair"],
  "Dentist": ["Check-ups", "Cleaning", "Fillings", "Emergency visits"],
  "Plumber": ["Emergency repairs", "Boilers", "Bathrooms", "Leak detection"],
  "Electrician": ["Fault finding", "Rewiring", "Lighting", "Safety checks"],
  "Roofer": ["Roof repairs", "New roofs", "Gutters", "Inspections"],
  "Auto repair": ["Servicing", "Brakes and tyres", "Diagnostics", "Bodywork"],
  "Laundry": ["Wash and fold", "Dry cleaning", "Bedding", "Pickup and delivery"],
  "Pet groomer": ["Bath and dry", "Full groom", "Nail trim", "Cat grooming"],
};
export const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
export const slugify = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const day = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(ms);
export const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
