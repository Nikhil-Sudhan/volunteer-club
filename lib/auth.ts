import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { isLocalDb, one, q, type Query } from "./db";
import type { Result } from "./types";
import { ageFrom } from "./validate";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = "tvc_session";
const DAYS = 30;

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" && !isLocalDb,
  path: "/",
};

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}
export async function checkPassword(password: string, stored: string | null) {
  // Always do the work, so a missing account takes as long as a wrong password.
  const [salt, hash] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  const got = await scrypt(password, Buffer.from(salt, "hex"), 64);
  return timingSafeEqual(got, Buffer.from(hash, "hex")) && stored !== null;
}

export async function startSession(userId: string, run: Query = q) {
  const t = token();
  await run("delete from sessions where expires_at < now()");
  await run("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))", [sha(t), userId, DAYS]);
  (await cookies()).set(COOKIE, t, { ...cookieOptions, maxAge: DAYS * 86400 });
}
export async function endSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await q("delete from sessions where token_hash = $1", [sha(t)]);
  jar.delete(COOKIE);
}

export type Viewer = {
  id: string;
  handle: string;
  name: string;
  kind: "person" | "org" | "pro";
  email: string | null;
  verified: boolean;
  field: string | null;
  city: string;
  age: number | null;
  parentEmail: string | null;
  isAdmin: boolean;
  unseen: number;
};

const admins = () => (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const u = await one(
    `select u.id, u.handle, u.name, u.kind, u.email, u.email_verified, u.verified, u.field, u.city, u.dob::text as dob, u.parent_email,
       (select count(*)::int from notices n where n.user_id = u.id and not n.seen) as unseen
     from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`,
    [sha(t)],
  );
  if (!u) return null;
  return {
    id: u.id, handle: u.handle, name: u.name, kind: u.kind, email: u.email, verified: u.verified, field: u.field, city: u.city,
    age: u.dob ? ageFrom(u.dob) : null, parentEmail: u.parent_email, unseen: u.unseen,
    isAdmin: u.email_verified && !!u.email && admins().includes(u.email.toLowerCase()),
  };
});

/** A problem we want the person to read, as opposed to a bug. */
export class Problem extends Error {
  constructor(message: string, public extra: { signIn?: boolean; fields?: Record<string, string> } = {}) {
    super(message);
  }
}
export async function requireViewer() {
  const v = await getViewer();
  if (!v) throw new Problem("Sign in or join the Club first.", { signIn: true });
  return v;
}

/** Runs an action and turns Problems into a result the page can show. */
export async function attempt<T extends object = object>(fn: () => Promise<T | void>): Promise<Result<T>> {
  try {
    return { ok: true, ...((await fn()) as T) };
  } catch (e) {
    if (e instanceof Problem) return { ok: false, error: e.message, ...e.extra };
    if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
    console.error(e);
    return { ok: false, error: "Something went wrong on our side. Please try again." };
  }
}

/** Allows `max` tries per `minutes` for a key, then asks people to wait. */
export async function limit(key: string, max: number, minutes: number) {
  const k = sha(key);
  await q("delete from rate_hits where at < now() - interval '1 day'");
  // Count this try before checking, so tries sent at the same moment can't all slip through.
  await q("insert into rate_hits (key) values ($1)", [k]);
  const row = await one("select count(*)::int as n from rate_hits where key = $1 and at > now() - make_interval(mins => $2::int)", [k, minutes]);
  if (row!.n > max) throw new Problem("That's a lot of tries. Please wait a few minutes and try again.");
}
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
export const notify = (run: Query, userId: string, body: string, href = "") =>
  run("insert into notices (user_id, body, href) values ($1, $2, $3)", [userId, body, href]);
