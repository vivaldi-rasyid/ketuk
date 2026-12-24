import Link from "next/link";
import { startDemo } from "@/app/actions";
import { Logo, Maker } from "@/components/ui";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  return <>
    <header className="top"><div className="wrap">
      <Logo />
      <nav aria-label="Main"><Link href="/how-it-works">How it works</Link><Link href="/leads">Cities</Link><Link href="/scan">Check a website</Link><Link href="/pricing">Pricing</Link></nav>
      <div className="end">{s ? <Link className="btn small" href="/app">Open Ketuk</Link> : <><Link href="/login">Sign in</Link><form action={startDemo}><button className="btn small">Try the demo</button></form></>}</div>
    </div></header>
    {children}
    <footer className="foot"><div className="wrap">
      <div><Logo /><p>“Ketuk” is Indonesian for “knock”.</p></div>
      <nav aria-label="Footer"><Link href="/how-it-works">How it works</Link><Link href="/leads">Cities</Link><Link href="/scan">Check a website</Link><Link href="/pricing">Pricing</Link><Link href="/about">About this project</Link></nav>
      <Maker />
      <p className="small">A portfolio project. The businesses in it are invented, and nothing you click costs money.</p>
    </div></footer>
  </>;
}
