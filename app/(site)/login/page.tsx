import { redirect } from "next/navigation";
import { startDemo } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { Entry } from "./entry";
export const metadata = { title: "Sign in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; busy?: string }> }) {
  if (await getSession()) redirect("/app");
  const q = await searchParams, next = typeof q.next === "string" ? q.next : "/app";
  return <main className="entry"><div className="box"><Entry next={next} /></div>
    <form action={startDemo} className="box brassbox"><h2>Just looking?</h2><p>Open a working studio with leads, projects and tokens in it. No account needed.</p><input type="hidden" name="next" value={next} /><button className="btn">Try the demo</button>{q.busy && <p className="msg bad">Too many demos were started from here. Wait ten minutes.</p>}</form></main>;
}
