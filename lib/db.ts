import { createClient, type Client, type InValue, type Transaction } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { seedLeads } from "./seed.ts";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pass TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, workspace_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('personal','team')),
  plan TEXT NOT NULL DEFAULT 'free', renews_at INTEGER, cancelled INTEGER NOT NULL DEFAULT 0, invite TEXT NOT NULL UNIQUE, demo INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS members (workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('owner','member')), skill TEXT NOT NULL DEFAULT '', joined_at INTEGER NOT NULL, PRIMARY KEY (workspace_id, user_id));
CREATE INDEX IF NOT EXISTS members_user ON members(user_id);
CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, workspace_id TEXT NOT NULL, user_id TEXT, delta INTEGER NOT NULL, reason TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ledger_ws ON ledger(workspace_id);
CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY, name TEXT NOT NULL, trade TEXT NOT NULL, city TEXT NOT NULL, country TEXT NOT NULL, address TEXT, phone TEXT, email TEXT, website TEXT,
  rating REAL, reviews INTEGER, score INTEGER NOT NULL, problem TEXT NOT NULL, findings TEXT NOT NULL, checked_at INTEGER NOT NULL, source TEXT NOT NULL CHECK (source IN ('demo','scan','own')), opted_out INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS leads_browse ON leads(opted_out, source, score);
CREATE TABLE IF NOT EXISTS unlocks (id TEXT PRIMARY KEY, lead_id TEXT NOT NULL, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'new', note TEXT NOT NULL DEFAULT '', follow_up TEXT, value INTEGER NOT NULL DEFAULT 0,
  share TEXT NOT NULL UNIQUE, locked_until INTEGER NOT NULL, created_at INTEGER NOT NULL, UNIQUE (lead_id, workspace_id));
CREATE INDEX IF NOT EXISTS unlocks_ws ON unlocks(workspace_id);
CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, unlock_id TEXT UNIQUE, name TEXT NOT NULL, client TEXT NOT NULL, fee INTEGER NOT NULL DEFAULT 0, due TEXT, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS projects_ws ON projects(workspace_id);
CREATE TABLE IF NOT EXISTS shares (project_id TEXT NOT NULL, user_id TEXT NOT NULL, percent INTEGER NOT NULL CHECK (percent BETWEEN 0 AND 100), PRIMARY KEY (project_id, user_id));
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, col TEXT NOT NULL DEFAULT 'todo', assignee TEXT, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id);
CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, user_id TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS comments_project ON comments(project_id);
CREATE TABLE IF NOT EXISTS city_requests (city TEXT PRIMARY KEY, votes INTEGER NOT NULL DEFAULT 1);
`;

type State = { client: Client; ready: Promise<void>; queue: Promise<unknown> };
const store = globalThis as unknown as { __ketuk?: State };

function open(): State {
  if (store.__ketuk) return store.__ketuk;
  const url = process.env.DATABASE_URL || "file:./data/ketuk.db";
  if (url === "file:./data/ketuk.db") mkdirSync("data", { recursive: true });
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  return (store.__ketuk = { client, ready: init(client, url.startsWith("file:")), queue: Promise.resolve() });
}

async function init(client: Client, local: boolean) {
  if (local) await client.execute("PRAGMA journal_mode = WAL");
  await client.executeMultiple(SCHEMA);
  const { rows } = await client.execute("SELECT 1 FROM leads LIMIT 1");
  if (rows.length) return;
  const now = Date.now();
  await client.batch(seedLeads().map((l) => ({
    sql: `INSERT OR IGNORE INTO leads (id,name,trade,city,country,address,phone,email,website,rating,reviews,score,problem,findings,checked_at,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'demo')`,
    args: [l.id, l.name, l.trade, l.city, l.country, l.address, l.phone, l.email, l.website, l.rating, l.reviews, l.score, l.problem, JSON.stringify(l.findings), now - l.daysAgo * 86400000],
  })), "write");
}

export type Args = InValue[];
/** libSQL rows carry a prototype that React refuses to pass to client components, so copy them. */
const plain = <T,>(rows: unknown[]) => rows.map((r) => ({ ...(r as object) })) as T[];

export async function all<T>(sql: string, args: Args = []): Promise<T[]> {
  const s = open(); await s.ready;
  return plain<T>((await s.client.execute({ sql, args })).rows);
}
export const one = async <T>(sql: string, args: Args = []): Promise<T | undefined> => (await all<T>(sql, args))[0];

export type Tx = { all<T>(sql: string, args?: Args): Promise<T[]>; one<T>(sql: string, args?: Args): Promise<T | undefined>; run(sql: string, args?: Args): Promise<number> };
const wrap = (t: Transaction): Tx => ({
  all: async <T>(sql: string, args: Args = []) => plain<T>((await t.execute({ sql, args })).rows),
  one: async <T>(sql: string, args: Args = []) => plain<T>((await t.execute({ sql, args })).rows)[0],
  run: async (sql, args = []) => (await t.execute({ sql, args })).rowsAffected,
});

/** Every write goes through here: one at a time in this process, and as a write
 *  transaction so other processes can’t slip in between a check and its update. */
export async function tx<T>(fn: (t: Tx) => Promise<T>): Promise<T> {
  const s = open(); await s.ready;
  const job = s.queue.then(async () => {
    const t = await s.client.transaction("write");
    try { const result = await fn(wrap(t)); await t.commit(); return result; }
    catch (e) { if (!t.closed) await t.rollback(); throw e; }
    finally { t.close(); }
  });
  s.queue = job.catch(() => {});
  return job;
}
export const run = (sql: string, args: Args = []) => tx((t) => t.run(sql, args));
