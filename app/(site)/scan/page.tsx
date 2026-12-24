import { getSession } from "@/lib/auth";
import { TRADES } from "@/lib/catalog";
import { Scanner } from "./scanner";
export const metadata = { title: "Check a website" };
export default async function ScanPage() {
  return <main className="wrap page narrow"><h1>Check a website</h1><p className="lede">Enter any public address. We open the homepage once, the way a visitor would, and list what we find.</p><Scanner signedIn={!!(await getSession())} trades={Object.keys(TRADES)} /></main>;
}
