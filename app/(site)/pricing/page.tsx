import { Packs, Plans } from "@/components/plans";
import { getSession } from "@/lib/auth";
export const metadata = { title: "Pricing" };
const FAQ = [
  ["What does a token do?", "It unlocks one lead for your whole workspace: name, phone number, website, all the proof, the openers, the mock-up and the report. Opening the same lead again is free."],
  ["Do unused tokens expire?", "No. They add up while your plan runs, and they stay when it ends."],
  ["Can a team share tokens?", "Yes. A plan belongs to a workspace, so everyone in the team uses the same tokens. An owner can also move tokens from one of their workspaces to another."],
  ["What if I add a business myself?", "Check its website and add it to your pipeline. That costs no token, and nobody else sees it."],
  ["Is this real money?", "No. Ketuk is a portfolio project, so the checkout is a demo and never asks for a card."],
];
export default async function Pricing() {
  const s = await getSession();
  return <main className="wrap page"><h1>Pay for doors you open</h1><p className="lede">Every feature is in every plan. A bigger plan gives you more tokens, a longer lock and more seats.</p>
    <Plans current={s?.ws.plan} /><Packs />
    <section className="band split"><h2>Questions</h2><div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
  </main>;
}
