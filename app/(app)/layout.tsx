import Link from "next/link";
import { logout, startDemo, switchWorkspace } from "@/app/actions";
import { AutoSubmit } from "@/components/forms";
import { NavLinks } from "@/components/nav";
import { Coin, Logo, Maker } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { balance } from "@/lib/store";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession(), tokens = s ? await balance(s.ws.id) : 0;
  return <div className="app">
    <header className="top"><div className="wrap wide">
      <Logo /><NavLinks />
      <div className="end">{s ? <>
        <Link className="tokens" href="/settings"><Coin /> {tokens}<span className="sr"> tokens</span></Link>
        <form action={switchWorkspace}><AutoSubmit key={s.ws.id} label="Workspace" name="workspace" defaultValue={s.ws.id}>{s.workspaces.map((w) => <option key={w.id} value={w.id}>{w.kind === "personal" ? `${w.name} (personal)` : w.name}</option>)}</AutoSubmit></form>
        <form action={logout}><button className="link">Sign out</button></form></>
        : <><Link href="/login">Sign in</Link><form action={startDemo}><button className="btn small">Try the demo</button></form></>}</div>
    </div></header>
    <main className="wrap wide">{children}</main>
    <footer className="foot"><div className="wrap wide"><Maker /><p className="small">A portfolio project. The businesses in it are invented.</p></div></footer>
  </div>;
}
