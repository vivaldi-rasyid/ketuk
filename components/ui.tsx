import Link from "next/link";
import { PROBLEMS, type Problem } from "@/lib/catalog";

export const Logo = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="logo" aria-label="Ketuk, home">
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden><path d="M5 30V11a11 9 0 0 1 22 0v19z" fill="var(--door)" /><circle cx="16" cy="13" r="2.4" fill="var(--brass)" /><circle className="ring" cx="16" cy="19" r="5.2" fill="none" stroke="var(--brass)" strokeWidth="2.6" /></svg>
    ketuk
  </Link>
);
/** Who made this, as the nameplate beside a front door. */
export const Maker = () => (
  <div className="maker">
    <span>Designed and built by</span>
    <a className="nameplate" href="https://www.linkedin.com/in/mvivaldirasyid/"><b>Vivaldi Rasyid</b> Contact me on LinkedIn</a>
    <a href="https://github.com/vivaldi-rasyid/ketuk">See the code on GitHub</a>
  </div>
);
/** The score as an enamel house number. */
export const Plate = ({ n, big }: { n: number; big?: boolean }) => <span className={big ? "plate big" : "plate"} aria-label={`Score ${n} of 100`}>{n}</span>;
export const Tag = ({ p }: { p: Problem }) => <span className={PROBLEMS[p].strong ? "tag strong" : "tag"}>{PROBLEMS[p].label}</span>;
export const Coin = () => <svg className="coin" viewBox="0 0 20 20" width="16" height="16" aria-hidden><circle cx="10" cy="10" r="9" fill="var(--brass)" /><circle cx="10" cy="10" r="4.2" fill="none" stroke="var(--ink)" strokeWidth="1.8" /></svg>;
export const Avatar = ({ name, id }: { name: string; id: string }) => {
  const hue = [...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 5;
  return <span className={`avatar a${hue}`} title={name} aria-hidden>{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;
};
