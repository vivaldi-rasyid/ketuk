import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import "./globals.css";

const overpass = Overpass({ subsets: ["latin"], variable: "--font", display: "swap" });
export const metadata: Metadata = {
  title: { default: "Ketuk: find the websites that need fixing", template: "%s | Ketuk" },
  authors: [{ name: "Vivaldi Rasyid", url: "https://www.linkedin.com/in/mvivaldirasyid/" }],
  description: "Find local businesses whose website is broken, contact them with proof, and deliver the fix as a team.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={overpass.variable}><body>{children}</body></html>;
}
