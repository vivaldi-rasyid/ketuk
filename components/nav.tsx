"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const LINKS = [["/app", "Leads"], ["/pipeline", "Pipeline"], ["/projects", "Projects"], ["/team", "Team"], ["/results", "Results"], ["/settings", "Settings"]];
export function NavLinks() {
  const at = usePathname();
  return <nav aria-label="Main">{LINKS.map(([h, t]) => <Link key={h} href={h} aria-current={at.startsWith(h) ? "page" : undefined}>{t}</Link>)}</nav>;
}
