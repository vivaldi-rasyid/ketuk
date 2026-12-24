"use client";
import Link from "next/link";
import { useActionState } from "react";
import { addOwn, check } from "@/app/actions";
import { Field, Form } from "@/components/forms";
import { PROBLEMS } from "@/lib/catalog";
export function Scanner({ signedIn, trades }: { signedIn: boolean; trades: string[] }) {
  const [s, go, busy] = useActionState(check, {});
  const r = s.report;
  return <>
    <form action={go} className="scanbar"><label htmlFor="url">Web address</label><div><input id="url" name="url" placeholder="example.com" required maxLength={300} autoComplete="off" autoCapitalize="none" spellCheck={false} defaultValue={r?.url ?? ""} key={r?.url} /><button className="btn" disabled={busy}>{busy ? "Checking…" : "Check website"}</button></div></form>
    <div aria-live="polite">
      {s.error && <p className="msg bad">{s.error}</p>}
      {r && <section className="report">
        <header><span className={r.status === "problems" ? "plate big" : "plate big ok"}>{r.status === "problems" ? r.score : r.status === "healthy" ? "OK" : "?"}</span><div>
          <h2>{r.status === "healthy" ? "Nothing obvious is wrong" : r.status === "unclear" ? "We couldn’t tell" : `${PROBLEMS[r.problem!].label}. ${PROBLEMS[r.problem!].sign}`}</h2>
          <p>{new URL(r.finalUrl).hostname}{r.ms > 0 && `, answered in ${r.ms < 100 ? "under 0.1" : (r.ms / 1000).toFixed(1)} seconds`}</p></div></header>
        {r.note && <p>{r.note}</p>}
        <ul className="finds">{r.findings.map((f) => <li key={f.text} className={PROBLEMS[f.kind].strong ? "strong" : ""}><b>{f.text}</b><span>{f.proof}</span></li>)}</ul>
        {r.status === "problems" && (signedIn ? <details className="own"><summary>Add this business to your pipeline</summary><Form action={addOwn} submit="Add to pipeline"><input type="hidden" name="url" value={r.url} /><Field label="Business name" name="name" required maxLength={80} /><Field label="City" name="city" required maxLength={60} /><div className="field"><label htmlFor="tr">Trade</label><select id="tr" name="trade">{trades.map((t) => <option key={t}>{t}</option>)}</select></div><Field label="Phone, if you have it" name="phone" type="tel" maxLength={30} /></Form></details>
          : <p><Link href="/login?next=/scan">Sign in</Link> to add this business to your pipeline.</p>)}
      </section>}
    </div>
  </>;
}
