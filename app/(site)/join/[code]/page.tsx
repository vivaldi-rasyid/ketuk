import { join } from "@/app/actions";
import { Form } from "@/components/forms";
import { requireSession } from "@/lib/auth";
import { one } from "@/lib/db";
export const metadata = { title: "Join a team" };
export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await requireSession(`/join/${code}`);
  const w = await one<{ name: string }>("SELECT name FROM workspaces WHERE invite=? AND kind='team'", [code]);
  return <main className="lone">{w ? <><h1>Join {w.name}</h1><p>You’ll share leads, projects and tokens with this team. Your personal workspace stays private.</p><Form action={join} submit="Join team"><input type="hidden" name="code" value={code} /></Form></> : <><h1>This invite link no longer works</h1><p>Ask the team’s owner for a new one.</p></>}</main>;
}
