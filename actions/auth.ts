"use server";
import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { attempt, checkPassword, clientIp, cookieOptions, endSession, hashPassword, limit, notify, Problem, sha, startSession, token } from "@/lib/auth";
import { isSkill, orgTypes } from "@/lib/constants";
import { one, q, tx } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { verifyFirebaseToken } from "@/lib/google";
import { ageFrom, cleanHandle, handleProblem, isEmail } from "@/lib/validate";
import messages from "@/messages/en.json";

const GOOGLE = "tvc_google";
const m = messages.join;

export type SignupForm = {
  kind: "person" | "org";
  name: string; orgName: string; orgType: string; orgTypeOther: string;
  skillOn: boolean; skillField: string; skillOther: string; profession: string;
  username: string; email: string; password: string; dob: string; city: string; darpan: string;
  adult: boolean; agree: boolean; truth: boolean;
};
type Payload = {
  handle: string; name: string; kind: string; email: string; password_hash: string | null; google_uid: string | null; dob: string | null; parent_email?: string;
  city: string; org_type: string | null; contact_name: string | null; darpan: string | null; field: string | null; profession: string | null;
};

const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

async function emailCode(id: string, to: string, about: "you" | "parent" | "reset", name = "") {
  const code = newCode();
  await q("update pending set email = $2, code_hash = $3, tries = 0, sent_at = now(), expires_at = now() + interval '20 minutes' where id = $1", [id, to, sha(id + code)]);
  const intro = {
    you: "Here's your code to finish joining The Volunteer Club.",
    parent: `${name} is under 18 and would like to join The Volunteer Club, a volunteering platform. If you're their parent or guardian and you agree, share this code with them.`,
    reset: "Here's your code to choose a new password.",
  }[about];
  const sent = await sendMail({ to, subject: `${code} is your Volunteer Club code`, intro, code, outro: "The code works for 20 minutes. If you didn't expect this email, you can ignore it." });
  return sent ? {} : { shownCode: code };
}

async function checkCode(id: string, purposes: string[], code: string) {
  const row = await one("select * from pending where id = $1 and expires_at > now() and code_hash is not null", [id]);
  if (!row || !purposes.includes(row.purpose)) throw new Problem("That code has expired. Go back and ask for a new one.");
  // Count the try first, so guesses sent at the same time can't slip past the limit.
  const [counted] = await q("update pending set tries = tries + 1 where id = $1 and tries < 5 returning tries", [id]);
  if (!counted) throw new Problem("Too many wrong codes. Go back and ask for a new one.");
  if (sha(id + code.replace(/\D/g, "")) !== row.code_hash) throw new Problem("That code isn't right. Check it and try again.");
  return row;
}

async function createAccount(p: Payload, emailVerified: boolean) {
  return tx(async (run) => {
    const [clash] = await run("select handle, email from users where handle = $1 or email = $2", [p.handle, p.email]);
    if (clash) throw new Problem(clash.handle === p.handle ? m.usernameProblems.taken : "That email already has an account. Sign in instead.");
    const [u] = await run(
      `insert into users (handle, name, kind, email, email_verified, password_hash, google_uid, dob, parent_email, city, org_type, contact_name, darpan, field, profession, causes)
       values ($1,$2,$3,$4,$5,$6,$7,$8::text::date,$9,$10,$11,$12,$13,$14,$15,$16::text::jsonb) returning id`,
      [p.handle, p.name, p.kind, p.email, emailVerified, p.password_hash, p.google_uid, p.dob, p.parent_email ?? null, p.city, p.org_type, p.contact_name, p.darpan, p.field, p.profession,
        JSON.stringify(p.kind === "pro" ? ["skills"] : [])],
    );
    await notify(run, u.id, `Welcome to the Club, ${p.name}. Add the causes you care about to your profile.`, "/me?tab=profile");
    if (p.kind === "pro") await notify(run, u.id, "Next step: send your registration or licence so we can verify you.", "/me?tab=verify");
    await startSession(u.id, run);
  });
}

async function googleHandover() {
  const id = (await cookies()).get(GOOGLE)?.value;
  return id ? await one("select * from pending where id = $1 and purpose = 'google' and expires_at > now()", [id]) : undefined;
}
export async function googleDetails() {
  const row = await googleHandover();
  return row ? { email: row.payload.email as string, name: row.payload.name as string } : null;
}

export async function handleTaken(value: string) {
  const h = cleanHandle(String(value));
  return handleProblem(h) === null && !!(await one("select 1 from users where handle = $1", [h]));
}

export async function startSignup(f: SignupForm) {
  return attempt<{ step: "under12" | "parent" | "code" | "done"; id?: string; shownCode?: string }>(async () => {
    const google = await googleHandover();
    const s = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
    const org = f.kind === "org";
    const handle = cleanHandle(s(f.username));
    const email = google ? google.payload.email : s(f.email, 254).toLowerCase();
    const age = org ? null : ageFrom(s(f.dob));
    const fields: Record<string, string> = {};
    const e = m.errors;
    if (org && !s(f.orgName)) fields.orgName = e.orgName;
    if (!s(f.name)) fields.name = e.name;
    const problem = handleProblem(handle);
    if (problem) fields.username = m.usernameProblems[problem];
    else if (await one("select 1 from users where handle = $1", [handle])) fields.username = m.usernameProblems.taken;
    if (!isEmail(email)) fields.email = e.email;
    if (!google && (String(f.password).length < 8 || String(f.password).length > 200)) fields.password = e.password;
    if (!s(f.city)) fields.city = e.city;
    if (!org && (age === null || age < 0 || age > 120)) fields.dob = e.dob;
    if (org && !f.adult) fields.adult = e.adult;
    if (org && !(orgTypes as readonly string[]).includes(f.orgType)) fields.orgTypeOther = e.other;
    if (org && f.orgType === "other" && !s(f.orgTypeOther)) fields.orgTypeOther = e.other;
    if (!org && f.skillOn && (!s(f.profession) || !isSkill(f.skillField))) fields.profession = e.profession;
    if (!org && f.skillOn && f.skillField === "other" && !s(f.skillOther)) fields.skillOther = e.other;
    if (!f.agree || !f.truth) fields.agree = e.agree;
    if (Object.keys(fields).length) throw new Problem("Check the highlighted fields.", { fields });
    if (age !== null && age < 12) return { step: "under12" };
    if (await one("select 1 from users where email = $1", [email])) throw new Problem("Check the highlighted fields.", { fields: { email: "That email already has an account. Sign in instead." } });
    await limit(`signup:${await clientIp()}`, 100, 60);
    await limit(`signup:${email}`, 5, 60);

    const pro = !org && f.skillOn;
    const payload: Payload = {
      handle, email, name: org ? s(f.orgName) : s(f.name), kind: org ? "org" : pro ? "pro" : "person",
      password_hash: google ? null : await hashPassword(f.password), google_uid: google?.payload.uid ?? null, dob: org ? null : s(f.dob), city: s(f.city, 80),
      org_type: org ? (f.orgType === "other" ? s(f.orgTypeOther, 60) : f.orgType) : null, contact_name: org ? s(f.name) : null, darpan: org ? s(f.darpan, 40) || null : null,
      field: pro ? f.skillField : null, profession: pro ? (f.skillField === "other" ? `${s(f.profession, 60)}, ${s(f.skillOther, 60)}` : s(f.profession, 60)) : null,
    };
    const minor = age !== null && age < 18;
    if (google && !minor) {
      await createAccount(payload, true);
      await q("delete from pending where id = $1", [google.id]);
      (await cookies()).delete(GOOGLE);
      return { step: "done" };
    }
    const id = token(24);
    await q("delete from pending where expires_at < now() - interval '1 day'");
    await q("insert into pending (id, purpose, email, payload, expires_at) values ($1, $2, $3, $4::text::jsonb, now() + interval '1 hour')", [id, minor ? "parent" : "signup", email, JSON.stringify(payload)]);
    if (minor) return { step: "parent", id };
    return { step: "code", id, ...(await emailCode(id, email, "you")) };
  });
}

export async function sendParentCode(id: string, parentEmail: string) {
  return attempt<{ shownCode?: string }>(async () => {
    const row = await one("select * from pending where id = $1 and purpose = 'parent' and expires_at > now()", [id]);
    if (!row) throw new Problem("This sign-up has expired. Please start again.");
    const to = String(parentEmail).trim().toLowerCase();
    if (!isEmail(to) || to === row.payload.email) throw new Problem(m.errors.parentEmail, { fields: { parentEmail: m.errors.parentEmail } });
    await limit(`parent:${id}`, 4, 60);
    await limit(`parent:${to}`, 6, 60);
    await q("update pending set payload = payload || jsonb_build_object('parent_email', $2::text) where id = $1", [id, to]);
    return emailCode(id, to, "parent", row.payload.name);
  });
}

export async function resendCode(id: string) {
  return attempt<{ shownCode?: string }>(async () => {
    const row = await one("select *, sent_at > now() - interval '30 seconds' as too_soon from pending where id = $1 and code_hash is not null and expires_at > now() - interval '1 hour'", [id]);
    if (!row) throw new Problem("This has expired. Please start again.");
    if (row.too_soon) throw new Problem("We've just sent one. Give it half a minute to arrive.");
    await limit(`resend:${id}`, 4, 60);
    return emailCode(id, row.email, row.purpose === "parent" ? "parent" : row.purpose === "reset" ? "reset" : "you", row.payload.name);
  });
}

export async function verifySignup(id: string, code: string) {
  return attempt(async () => {
    const row = await checkCode(id, ["signup", "parent"], String(code));
    // For under-18s the code proves the parent's email, not the member's own.
    await createAccount(row.payload, row.purpose === "signup" || !!row.payload.google_uid);
    await q("delete from pending where id = $1", [id]);
    (await cookies()).delete(GOOGLE);
  });
}

export async function signIn(email: string, password: string) {
  return attempt(async () => {
    const e = String(email).trim().toLowerCase();
    await limit(`signin:${await clientIp()}`, 40, 15);
    await limit(`signin:${e}`, 10, 15);
    const u = await one("select id, password_hash from users where email = $1", [e]);
    if (!(await checkPassword(String(password).slice(0, 200), u?.password_hash ?? null))) throw new Problem("That email and password don't match.");
    await startSession(u!.id);
  });
}
export async function signOut() {
  await endSession();
}

export async function requestReset(email: string) {
  return attempt<{ id: string; shownCode?: string }>(async () => {
    const e = String(email).trim().toLowerCase();
    if (!isEmail(e)) throw new Problem(m.errors.email);
    await limit(`reset:${await clientIp()}`, 60, 60);
    await limit(`reset:${e}`, 4, 60);
    const id = token(24);
    // Same answer either way, so nobody can use this to find out who has an account.
    const u = await one("select id, name from users where email = $1", [e]);
    if (!u) return { id };
    await q("insert into pending (id, purpose, email, payload, expires_at) values ($1, 'reset', $2, $3::text::jsonb, now() + interval '20 minutes')", [id, e, JSON.stringify({ user: u.id, name: u.name })]);
    return { id, ...(await emailCode(id, e, "reset")) };
  });
}
export async function finishReset(id: string, code: string, password: string) {
  return attempt(async () => {
    if (String(password).length < 8 || String(password).length > 200) throw new Problem(m.errors.password, { fields: { password: m.errors.password } });
    const row = await checkCode(id, ["reset"], String(code));
    const hash = await hashPassword(password);
    await tx(async (run) => {
      await run("update users set password_hash = $2, email_verified = true where id = $1", [row.payload.user, hash]);
      await run("delete from sessions where user_id = $1", [row.payload.user]);
      await run("delete from pending where id = $1", [id]);
      await startSession(row.payload.user, run);
    });
  });
}

export async function googleSignIn(idToken: string) {
  return attempt<{ step: "in" | "join" }>(async () => {
    const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    if (!project) throw new Problem("Google sign-in isn't switched on yet. Use your email for now.");
    let who;
    try {
      who = await verifyFirebaseToken(String(idToken), project);
    } catch (e) {
      console.error("Google sign-in:", e);
      throw new Problem("Google sign-in didn't go through. Please try again.");
    }
    const u = await one("select id, google_uid, email_verified from users where google_uid = $1 or email = $2 order by (google_uid = $1) desc nulls last limit 1", [who.uid, who.email]);
    if (u) {
      if (u.google_uid !== who.uid) {
        // Only link when the account's owner has already proved this address is theirs.
        if (!u.email_verified) throw new Problem("That email already has an account. Sign in with your password, or reset it first.");
        await q("update users set google_uid = $2 where id = $1", [u.id, who.uid]);
      }
      await startSession(u.id);
      return { step: "in" };
    }
    const id = token(24);
    await q("insert into pending (id, purpose, email, payload, expires_at) values ($1, 'google', $2, $3::text::jsonb, now() + interval '1 hour')", [id, who.email, JSON.stringify(who)]);
    (await cookies()).set(GOOGLE, id, { ...cookieOptions, maxAge: 3600 });
    return { step: "join" };
  });
}
