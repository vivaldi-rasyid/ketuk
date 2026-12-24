import Link from "next/link";
export default function NotFound() {
  return <main className="lone"><h1>Nobody lives at this address</h1><p>The page may have moved, or the link is incomplete.</p><Link className="btn" href="/">Go to the front page</Link></main>;
}
