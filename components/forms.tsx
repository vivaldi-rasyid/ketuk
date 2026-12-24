"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import type { State } from "@/app/actions";

type Action = (s: State, f: FormData) => Promise<State>;
/** A form that shows its own result and keeps what was typed when something is wrong. */
export function Form({ action, children, submit, className, reset, quiet }: { action: Action; children?: React.ReactNode; submit: string; className?: string; reset?: boolean; quiet?: boolean }) {
  const [state, setState] = useState<State>({});
  const [busy, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} className={className ?? "form"} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      start(async () => { const r = await action({}, data); setState(r ?? {}); if (reset && !r?.error) ref.current?.reset(); });
    }}>
      {children}
      <button className={quiet ? "btn quiet" : "btn"} disabled={busy}>{busy ? "Working…" : submit}</button>
      <p className={state.error ? "msg bad" : "msg"} role="status">{state.error ?? state.ok}</p>
    </form>
  );
}
export function Field({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><input id={id} aria-describedby={hint ? id + "h" : undefined} {...p} />{hint && <small id={id + "h"}>{hint}</small>}</div>;
}
/** Reloads the page with the new filters as soon as one changes. */
export function AutoForm({ children, className, action }: { children: React.ReactNode; className?: string; action: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <form className={className} action={action} aria-busy={busy} onChange={(e) => {
      const q = new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v) as [string, string][]);
      start(() => router.push(`${action}?${q}`, { scroll: false }));
    }}>{children}<noscript><button className="btn quiet">Apply filters</button></noscript></form>
  );
}
export const AutoSubmit = ({ label, children, ...p }: { label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) =>
  <select aria-label={label} {...p} onChange={(e) => e.currentTarget.form?.requestSubmit()}>{children}</select>;

export function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, set] = useState("");
  return <button type="button" className="btn quiet small" onClick={async () => {
    try { await navigator.clipboard.writeText(text); set("Copied"); } catch { set("Select and copy by hand"); }
    setTimeout(() => set(""), 2000);
  }}><span aria-live="polite">{done || label}</span></button>;
}
export function Openers({ items }: { items: { id: string; label: string; text: string }[] }) {
  const [on, set] = useState(items[0].id);
  const [edits, edit] = useState<Record<string, string>>({});
  const item = items.find((i) => i.id === on)!, value = edits[on] ?? item.text;
  return <div className="openers">
    <div className="tabs" role="group" aria-label="Kind of message">{items.map((i) => <button key={i.id} type="button" aria-pressed={i.id === on} onClick={() => set(i.id)}>{i.label}</button>)}<Copy text={value} label="Copy text" /></div>
    <textarea aria-label={`${item.label} text`} rows={9} value={value} onChange={(e) => edit({ ...edits, [on]: e.target.value })} />
  </div>;
}
/** Hides names on screen, for screen recordings. */
export function BlurToggle() {
  const [on, set] = useState(false);
  useEffect(() => { document.body.classList.toggle("blur", on); return () => document.body.classList.remove("blur"); }, [on]);
  return <label className="check"><input type="checkbox" checked={on} onChange={(e) => { e.stopPropagation(); set(e.target.checked); }} /> Blur names for recording</label>;
}

export type Card = { id: string; column: string; label: string; body: React.ReactNode };
export function Board({ columns, cards, move, empty }: { columns: readonly { id: string; label: string }[]; cards: Card[]; move: (id: string, column: string) => Promise<void>; empty: string }) {
  const [list, shift] = useOptimistic(cards, (s, m: { id: string; column: string }) => s.map((c) => (c.id === m.id ? { ...c, column: m.column } : c)));
  const [, start] = useTransition();
  const [over, setOver] = useState("");
  const go = (id: string, column: string) => start(async () => { shift({ id, column }); await move(id, column); });
  return <div className="board" style={{ "--cols": columns.length } as React.CSSProperties}>
    {columns.map((c) => {
      const mine = list.filter((x) => x.column === c.id);
      return <section key={c.id} aria-label={c.label} className={over === c.id ? "col over" : "col"}
        onDragOver={(e) => { e.preventDefault(); setOver(c.id); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(""); }}
        onDrop={(e) => { e.preventDefault(); setOver(""); const id = e.dataTransfer.getData("text/card"); if (id) go(id, c.id); }}>
        <h2>{c.label} <span>{mine.length}</span></h2>
        {mine.map((x) => <article key={x.id} className="card" draggable onDragStart={(e) => { e.dataTransfer.setData("text/card", x.id); e.dataTransfer.effectAllowed = "move"; }}>
          {x.body}
          <select aria-label={`Move ${x.label}`} value={x.column} onChange={(e) => go(x.id, e.target.value)}>{columns.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
        </article>)}
        {!mine.length && <p className="none">{empty}</p>}
      </section>;
    })}
  </div>;
}
export function Assign({ task, title, value, people, assign, remove }: { task: string; title: string; value: string; people: { id: string; name: string }[]; assign: (t: string, u: string) => Promise<void>; remove: (t: string) => Promise<void> }) {
  const [busy, start] = useTransition();
  return <div className="assign">
    <select aria-label={`Who does: ${title}`} disabled={busy} value={value} onChange={(e) => start(() => assign(task, e.target.value))}><option value="">Nobody yet</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
    <button type="button" className="x" disabled={busy} aria-label={`Delete task: ${title}`} onClick={() => start(() => remove(task))}>Delete</button>
  </div>;
}
