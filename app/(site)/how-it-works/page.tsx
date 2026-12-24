import Link from "next/link";
import { MAX_SALES } from "@/lib/catalog";
export const metadata = { title: "How it works" };
const STEPS = [
  ["We open the website", "Ketuk loads the homepage like a visitor would. It follows redirects, reads the certificate, times the answer and looks for spam, sales pages and old footers."],
  ["We score what’s wrong", "The score out of 100 starts from the worst problem. Hacked and lost domains score highest, because the owner sees the damage at once. More findings and more reviews push it up a little."],
  ["You unlock the lead", "One token shows the name, phone number and website. While your lock runs, the lead disappears for everyone else."],
  ["You make contact", "You get a phone opener, a WhatsApp message and an email to edit, a mock-up of a new homepage, and a page with the proof that you can send."],
  ["Your team builds it", "Mark the lead as won and it becomes a project. Tasks come from the findings, and you agree on how to split the fee."],
];
export default function How() {
  return <main className="wrap page"><h1>From a broken page to a paid project</h1>
    <ol className="steps">{STEPS.map(([h, p]) => <li key={h}><h2>{h}</h2><p>{p}</p></li>)}</ol>
    <section className="band split"><div><h2>What we leave out</h2><p>A list is only useful if you can trust it.</p></div>
      <dl className="faults"><div><dt>Doubtful results</dt><dd>If a site turns our check away, we say so and don’t call it broken.</dd></div><div><dt>Overworked leads</dt><dd>A lead is unlocked by {MAX_SALES} members at most, one at a time.</dd></div><div><dt>Owners who said no</dt><dd>Every report has a removal button. One click takes the business out for all members.</dd></div><div><dt>Guessed emails</dt><dd>We only show an address the business published itself.</dd></div></dl></section>
    <p className="acts"><Link className="btn" href="/app">Browse leads</Link><Link className="btn quiet" href="/scan">Check a website</Link></p>
  </main>;
}
