import { getSession } from "@/lib/auth";
import { PROBLEMS } from "@/lib/catalog";
import { pipeline } from "@/lib/store";
/** Quotes a value, and defuses text a spreadsheet would run as a formula. */
const cell = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) && !/^\+[\d\s()-]+$/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
export async function GET() {
  const s = await getSession();
  if (!s) return new Response("Sign in first.", { status: 401 });
  const rows = await pipeline(s.ws.id);
  const head = ["Name", "Trade", "City", "Country", "Phone", "Email", "Website", "Score", "Problem", "Stage", "Next contact", "Worth (USD)", "Note"];
  const body = rows.map((r) => [r.name, r.trade, r.city, r.country, r.phone, r.email, r.website, r.score, PROBLEMS[r.problem].label, r.stage, r.follow_up, r.value, r.note]);
  return new Response("\uFEFF" + [head, ...body].map((l) => l.map(cell).join(",")).join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="ketuk-pipeline.csv"', "cache-control": "no-store" } });
}
