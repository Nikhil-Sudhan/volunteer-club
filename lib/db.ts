import { readFile } from "node:fs/promises";
import path from "node:path";
import { seedSamples } from "./seed";

type Row = Record<string, any>;
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
type Db = { q: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };

/** True when no DATABASE_URL is set and we fall back to the built-in local database. */
export const isLocalDb = !process.env.DATABASE_URL;

const store = globalThis as typeof globalThis & { __tvcDb?: Promise<Db> };

function connect(): Promise<Db> {
  return isLocalDb ? connectLocal() : connectPostgres(process.env.DATABASE_URL!);
}

async function connectPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // Supabase's transaction pooler (port 6543) needs prepare:false, and hangs if a connection is sent a second query before the first is answered, so max_pipeline is 1.
  const sql = postgres(url, { ssl: local ? false : "require", prepare: false, max: 5, max_pipeline: 1, idle_timeout: 20 });
  const wrap =
    (s: { unsafe: Function }): Query =>
    async (text, params = []) =>
      [...(await s.unsafe(text, params))] as any;
  return { q: wrap(sql), tx: (fn) => sql.begin((t) => fn(wrap(t))) as any };
}

async function connectLocal(): Promise<Db> {
  if (process.env.VERCEL) throw new Error("DATABASE_URL is missing. Add it in Vercel, Settings, Environment Variables.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdir } = await import("node:fs/promises");
  const dir = process.env.LOCAL_DB_DIR ?? "./.data/db";
  await mkdir(dir, { recursive: true });
  const pg = await PGlite.create(dir);
  await pg.exec(await readFile(path.join(process.cwd(), "supabase/schema.sql"), "utf8"));
  const wrap =
    (s: { query: Function }): Query =>
    async (text, params = []) =>
      (await s.query(text, params)).rows as any;
  const db: Db = { q: wrap(pg), tx: (fn) => pg.transaction((t) => fn(wrap(t))) as any };
  const [{ n }] = await db.q("select count(*)::int as n from users");
  if (n === 0) await db.tx(seedSamples);
  return db;
}

function db() {
  store.__tvcDb ??= connect().catch((e) => {
    store.__tvcDb = undefined;
    throw e;
  });
  return store.__tvcDb;
}

export const q: Query = async (text, params) => (await db()).q(text, params);
export const one = async <T = Row>(text: string, params?: unknown[]) => (await q<T>(text, params))[0] as T | undefined;
export const tx = async <T>(fn: (q: Query) => Promise<T>) => (await db()).tx(fn);
