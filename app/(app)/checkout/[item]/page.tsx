import Link from "next/link";
import { notFound } from "next/navigation";
import { purchase } from "@/app/actions";
import { Form } from "@/components/forms";
import { Coin } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { money, PACKS, PLANS, type PackId, type PlanId } from "@/lib/catalog";
export const metadata = { title: "Checkout" };
export default async function Checkout({ params }: { params: Promise<{ item: string }> }) {
  const { item } = await params, s = await requireSession(`/checkout/${item}`);
  const plan = item !== "free" && Object.hasOwn(PLANS, item) ? PLANS[item as PlanId] : null, pack = Object.hasOwn(PACKS, item) ? PACKS[item as PackId] : null, p = plan ?? pack;
  if (!p) notFound();
  return <div className="checkout"><h1>{plan ? `${plan.name} plan` : p.name}</h1>
    <dl><div><dt>For</dt><dd>{s.ws.kind === "team" ? s.ws.name : `${s.ws.name} (personal)`}</dd></div><div><dt>You get</dt><dd><Coin /> {p.tokens} tokens{plan && " every month"}</dd></div>{plan && <div><dt>Leads stay yours for</dt><dd>{plan.lockDays} days</dd></div>}<div className="sum"><dt>Price</dt><dd>{money(p.price)}{plan && " a month"}</dd></div></dl>
    <p className="notice">This is a demo checkout. No card is asked for and no money moves.</p>
    {s.owner ? <Form action={purchase} submit={plan ? `Start ${plan.name} for free` : "Add tokens for free"}><input type="hidden" name="item" value={item} /></Form> : <p>Only the owner of {s.ws.name} can do this. Switch to another workspace at the top.</p>}<Link href="/settings">Back to settings</Link></div>;
}
