"use client";
import { useState } from "react";

const SHOPS = [
  { id: "cafe", trade: "Cafe", wall: "#f4a7b9", awn: "#c22f4b", score: 97, problem: "Hacked", line: "The homepage is covered in gambling adverts.", proof: "The owner sees a normal page. Search engines see “slot gacor” forty times." },
  { id: "barber", trade: "Barber", wall: "#a9d6e8", awn: "#1f45d6", score: 51, problem: "Not mobile", line: "The page never learned to fit a phone.", proof: "Open it on a phone and you have to zoom in to find the opening hours." },
  { id: "florist", trade: "Florist", wall: "#c8dfb4", awn: "#1d7a57", score: 83, problem: "Domain lost", line: "The address expired and is now for sale.", proof: "Type it into a browser. You get a sales page, not flowers." },
  { id: "bakery", trade: "Bakery", wall: "#f3cf7a", awn: "#a85a12", score: 38, problem: "Outdated", line: "The footer still says © 2014.", proof: "Scroll to the bottom. Customers wonder if the shop is still open." },
  { id: "garage", trade: "Garage", wall: "#c9c4e6", awn: "#4b3a9b", score: 72, problem: "Not secure", line: "The security certificate ran out in spring.", proof: "Chrome shows a red warning before anyone sees the site." },
];
type Shop = (typeof SHOPS)[number];

function Front({ s, open }: { s: Shop; open: boolean }) {
  const tiny = s.id === "barber";
  return <svg viewBox="0 0 220 300" className={open ? "shop open" : "shop"} aria-hidden>
    <rect x="1" y="24" width="218" height="276" fill={s.wall} />
    <rect x="0" y="14" width="220" height="14" fill="var(--ink)" />
    <rect x="30" y="42" width="60" height="42" fill="#fff" opacity=".85" /><rect x="130" y="42" width="60" height="42" fill="#fff" opacity=".85" />
    <path d="M60 42v42M30 63h60M160 42v42M130 63h60" stroke={s.wall} strokeWidth="4" />
    <rect x="14" y="98" width="192" height="30" fill="var(--ink)" /><text x="110" y="120" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">{s.trade}</text>
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d={`M${14 + i * 24} 128h24v20a12 10 0 0 1-24 0z`} fill={i % 2 ? "#fff" : s.awn} />)}
    <rect x="22" y="172" width="98" height="86" fill={s.id === "florist" ? "#7d879f" : "#e9f3fb"} stroke="var(--ink)" strokeWidth="4" />
    {s.id === "cafe" && <g fontWeight="800" fontSize="13"><g transform="rotate(-5 60 196)"><rect x="28" y="182" width="62" height="28" fill="#ffc62e" /><text x="35" y="201">SLOT 777</text></g><g transform="rotate(7 84 232)"><rect x="52" y="212" width="62" height="28" fill="#c22f4b" /><text x="61" y="231" fill="#fff">BONUS!</text></g><rect x="27" y="228" width="34" height="24" fill="#1d7a57" /><text x="31" y="245" fill="#fff" fontSize="11">JP 88</text></g>}
    {s.id === "florist" && <g>{[184, 196, 208, 220, 232, 244].map((y) => <path key={y} d={`M24 ${y}h94`} stroke="#59637c" strokeWidth="2" />)}<g transform="rotate(-4 70 214)"><rect x="32" y="196" width="78" height="34" fill="#fff" stroke="var(--ink)" strokeWidth="3" /><text x="71" y="218" textAnchor="middle" fontSize="15" fontWeight="800">FOR SALE</text></g></g>}
    {s.id === "bakery" && <g><path d="M24 174l38 0M24 174l0 36M24 174l28 28M36 174q2 14-12 14M50 174q2 28-26 28" stroke="#8b93a7" fill="none" strokeWidth="1.5" /><rect x="50" y="216" width="56" height="28" fill="#fff" stroke="#8b93a7" strokeWidth="2" /><text x="78" y="235" textAnchor="middle" fontSize="14" fontWeight="800" fill="#59637c">© 2014</text></g>}
    {s.id === "garage" && <g><path d="M22 180L120 250M22 250L120 180" stroke="#ffc62e" strokeWidth="13" /><path d="M22 180L120 250M22 250L120 180" stroke="var(--ink)" strokeWidth="13" strokeDasharray="10 14" /></g>}
    {tiny && <g><circle cx="56" cy="206" r="13" fill="#1a2147" /><path d="M36 256q0-32 20-32t20 32z" fill="#1f45d6" /><rect x="90" y="184" width="12" height="66" fill="#fff" stroke="var(--ink)" strokeWidth="2" /><path d="M91 198l10-8M91 214l10-8M91 230l10-8M91 246l10-8" stroke="#c22f4b" strokeWidth="4" /></g>}
    <g transform={tiny ? "translate(160 300) scale(.42) translate(-164 -300)" : undefined}>
      <rect x="136" y="172" width="60" height="128" fill="#101637" /><path d="M150 300l10-50h16l10 50z" fill="#ffc62e" opacity=".9" />
      <g className="leaf"><rect x="136" y="172" width="60" height="128" fill={s.awn} stroke="var(--ink)" strokeWidth="4" /><rect x="146" y="184" width="40" height="38" fill="#e9f3fb" opacity=".9" /><circle cx="166" cy="238" r="3" fill="#ffc62e" /><circle className="ring" cx="166" cy="245" r="7" fill="none" stroke="#ffc62e" strokeWidth="3.4" /></g>
    </g>
  </svg>;
}

export function Street() {
  const [at, set] = useState(0);
  const [knocks, count] = useState(0);
  const s = SHOPS[at];
  return <div className="street">
    <div className="row" role="group" aria-label="Five shops. Knock on a door to see what is wrong with its website.">
      {SHOPS.map((x, i) => <button key={x.id} type="button" className="front" aria-pressed={i === at} onClick={() => { set(i); count(knocks + 1); }}><Front s={x} open={i === at} /><span className="sr">Knock at the {x.trade.toLowerCase()}</span></button>)}
    </div>
    <div className="pavement"><div className="wrap answer" aria-live="polite">
      <span className="plate big">{s.score}</span>
      <div key={s.id} className={knocks ? "said fresh" : "said"}><h2>{s.line}</h2><p>{s.proof}</p></div>
      <p className="tip">Knock on another door</p>
    </div></div>
  </div>;
}
