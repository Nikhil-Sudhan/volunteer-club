"use server";
import { randomInt } from "node:crypto";
import { attempt, checkPassword, endSession, limit, notify, Problem, requireViewer } from "@/lib/auth";
import { isCause, isSkill, routes } from "@/lib/constants";
import { one, q, tx } from "@/lib/db";
import { cleanHandle, hoursFrom, isWebLink } from "@/lib/validate";

const s = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/* Crew */
export async function toggleCrew(handle: string) {
  return attempt<{ mine: "requested" | "in" | null }>(async () => {
    const v = await requireViewer();
    await limit(`crew:${v.id}`, 60, 60);
    const t = await one("select id, kind, name from users where handle = $1", [handle]);
    if (!t) throw new Problem("That profile isn't here any more.");
    if (t.id === v.id) throw new Problem("That's you!");
    if (await one("delete from crew where target_id = $1 and member_id = $2 returning 1 as x", [t.id, v.id])) return { mine: null };
    const status = t.kind === "person" ? "requested" : "in";
    await q("insert into crew (target_id, member_id, status) values ($1,$2,$3) on conflict do nothing", [t.id, v.id, status]);
    await notify(q, t.id, status === "in" ? `@${v.handle} joined your crew.` : `@${v.handle} wants to be in your crew.`, status === "in" ? routes.profile(v.handle) : "/me?tab=crew");
    return { mine: status };
  });
}
export async function decideCrew(handle: string, yes: boolean) {
  return attempt(async () => {
    const v = await requireViewer();
    const u = await one("select id from users where handle = $1", [handle]);
    const row = u && (yes
      ? await one("update crew set status = 'in' where target_id = $1 and member_id = $2 and status = 'requested' returning 1 as x", [v.id, u.id])
      : await one("delete from crew where target_id = $1 and member_id = $2 returning 1 as x", [v.id, u.id]));
    if (!row) throw new Problem("That request isn't there any more.");
    if (yes) {
      // Between two people, crew goes both ways.
      if (v.kind === "person") await q("insert into crew (target_id, member_id, status) select $1::uuid, $2::uuid, 'in' where (select kind from users where id = $1::uuid) = 'person' on conflict (target_id, member_id) do update set status = 'in'", [u.id, v.id]);
      await notify(q, u.id, `@${v.handle} added you to their crew.`, routes.profile(v.handle));
    }
  });
}

/* Profile */
export async function saveProfile(p: { name: string; city: string; bio: string; causes: string[]; darpan?: string; profession?: string }) {
  return attempt(async () => {
    const v = await requireViewer();
    const [name, city] = [s(p.name, 80), s(p.city, 80)];
    if (!name) throw new Problem("Enter your name.");
    if (!city) throw new Problem("Enter your city.");
    // Changing what we verified means it has to be checked again.
    await q(
      `update users set name = $2, city = $3, bio = $4, causes = $5::text::jsonb,
         verified = verified and name = $2 and coalesce(darpan, '') = coalesce($6, '') and coalesce(profession, '') = coalesce($7, ''),
         darpan = $6, profession = $7 where id = $1`,
      [v.id, name, city, s(p.bio, 300), JSON.stringify([...new Set(p.causes)].filter(isCause)), v.kind === "org" ? s(p.darpan, 40) || null : null, v.kind === "pro" ? s(p.profession, 120) || null : null],
    );
  });
}
export async function markSeen() {
  return attempt(async () => {
    const v = await requireViewer();
    await q("update notices set seen = true where user_id = $1 and not seen", [v.id]);
  });
}
export async function deleteAccount(password: string) {
  return attempt(async () => {
    const v = await requireViewer();
    const u = await one("select password_hash from users where id = $1", [v.id]);
    await limit(`delete:${v.id}`, 5, 15);
    if (u!.password_hash ? !(await checkPassword(String(password), u!.password_hash)) : String(password).trim().toLowerCase() !== v.handle)
      throw new Problem(u!.password_hash ? "That password isn't right." : "Type your username to confirm.");
    await tx(async (run) => {
      for (const n of await run(
        "select distinct s.user_id, p.title from signups s join posts p on p.slug = s.post_slug where p.host_id = $1 and p.status = 'live' and s.status <> 'declined'", [v.id],
      )) await notify(run, n.user_id, `“${n.title}” has been called off by the organiser.`);
      await run("delete from users where id = $1", [v.id]);
    });
    await endSession();
  });
}

/* Teammates: up to four people who can help run an organisation's posts */
export async function addTeammate(handle: string) {
  return attempt(async () => {
    const v = await requireViewer();
    if (v.kind !== "org") throw new Problem("Only organisations have teammates.");
    const u = await one("select id, kind from users where handle = $1", [cleanHandle(String(handle))]);
    if (!u || u.kind === "org") throw new Problem("We couldn't find a person with that @handle.");
    await tx(async (run) => {
      await run("select 1 from users where id = $1 for update", [v.id]);
      const [{ n }] = await run("select count(*)::int as n from teammates where org_id = $1", [v.id]);
      if (n >= 4) throw new Problem("You can have up to four teammates. Remove one first.");
      const [row] = await run("insert into teammates (org_id, user_id) values ($1,$2) on conflict do nothing returning 1 as x", [v.id, u.id]);
      if (!row) throw new Problem("They're already on your team.");
      await notify(run, u.id, `${v.name} added you to their team. You can now help run their posts.`, "/me?tab=hosting");
    });
  });
}
export async function removeTeammate(handle: string) {
  return attempt(async () => {
    const v = await requireViewer();
    await q("delete from teammates where org_id = $1 and user_id = (select id from users where handle = $2)", [v.id, handle]);
  });
}

/* Verification */
export async function askToVerify(note: string, fileId: string | null) {
  return attempt(async () => {
    const v = await requireViewer();
    if (v.kind === "person") throw new Problem("Badges are for professionals and organisations.");
    if (v.verified) throw new Problem("You're already verified.");
    const n = s(note, 500);
    const file = fileId && (await one("select id from files where id = $1 and owner_id = $2 and kind = 'credential'", [fileId, v.id]));
    if (!file) throw new Problem(v.kind === "pro" ? "Add a photo or PDF of your registration or licence." : "Add a photo or PDF of your registration certificate.");
    await limit(`verify:${v.id}`, 5, 60 * 24);
    await tx(async (run) => {
      await run("delete from files where id in (select file_id from verifications where user_id = $1 and status = 'waiting')", [v.id]);
      await run("delete from verifications where user_id = $1 and status = 'waiting'", [v.id]);
      await run("insert into verifications (user_id, note, file_id) values ($1,$2,$3)", [v.id, n, file.id]);
    });
  });
}
async function requireAdmin() {
  const v = await requireViewer();
  if (!v.isAdmin) throw new Problem("This page is for the Volunteer Club team.");
  return v;
}
export async function decideVerification(id: string, yes: boolean) {
  return attempt(async () => {
    await requireAdmin();
    await tx(async (run) => {
      const [r] = await run("update verifications set status = $2 where id = $1 and status = 'waiting' returning user_id, file_id", [id, yes ? "approved" : "declined"]);
      if (!r) throw new Problem("Someone has already decided this one.");
      // The policy promises the document is deleted once we've decided.
      if (r.file_id) await run("delete from files where id = $1", [r.file_id]);
      if (yes) await run("update users set verified = true where id = $1", [r.user_id]);
      await notify(run, r.user_id, yes ? "You're verified. Your badge is on your profile." : "We couldn't verify you with that document. Please send a clearer one.", "/me?tab=verify");
    });
  });
}
export async function closeReport(id: string, hide: boolean) {
  return attempt(async () => {
    await requireAdmin();
    const r = await one("update reports set status = 'closed' where id = $1 returning post_slug", [id]);
    if (r && hide) {
      const p = await one("update posts set status = 'hidden' where slug = $1 returning host_id, title", [r.post_slug]);
      await q("update reports set status = 'closed' where post_slug = $1", [r.post_slug]);
      if (p) await notify(q, p.host_id, `“${p.title}” was taken down because it breaks the community guidelines.`, routes.guidelines);
    }
  });
}

/* Skills for a Cause */
export async function offerSession(f: { title: string; field: string; when: string; length: string; slots: number; languages: string }) {
  return attempt(async () => {
    const v = await requireViewer();
    if (v.kind !== "pro" || !v.verified) throw new Problem("You can offer sessions once you're verified.");
    const [title, when, length] = [s(f.title, 80), s(f.when, 80), s(f.length, 60)];
    const fields: Record<string, string> = {};
    if (title.length < 8) fields.title = "Give it a title of at least 8 characters.";
    if (!when) fields.when = "Say when it runs.";
    if (!length) fields.length = "Say how long each slot is.";
    if (!Number.isInteger(f.slots) || f.slots < 1 || f.slots > 200) fields.slots = "Enter a number from 1 to 200.";
    const languages = s(f.languages, 120).split(",").map((l) => l.trim()).filter(Boolean).slice(0, 8);
    if (!languages.length) fields.languages = "Add at least one language.";
    if (!isSkill(f.field)) fields.field = "Pick a field.";
    if (Object.keys(fields).length) throw new Problem("Check the highlighted fields.", { fields });
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "session"}-${randomInt(36 ** 3, 36 ** 4).toString(36)}`;
    await q("insert into guidance (slug, pro_id, title, field, when_text, length, hours, slots, languages) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb)", [
      slug, v.id, title, f.field, when, length, hoursFrom(length), f.slots, JSON.stringify(languages),
    ]);
  });
}
export async function closeSession(slug: string) {
  return attempt(async () => {
    const v = await requireViewer();
    await q("update guidance set status = 'closed' where slug = $1 and pro_id = $2", [slug, v.id]);
  });
}
export async function toggleSlot(slug: string, need: string) {
  return attempt<{ mine: "requested" | null }>(async () => {
    const v = await requireViewer();
    await limit(`slot:${v.id}`, 30, 60);
    return tx(async (run) => {
      await run("select 1 from guidance where slug = $1 for update", [slug]);
      const [g] = await run(
        `select g.*, slots - base_taken - (select count(*)::int from slot_requests r where r.guidance_slug = g.slug and r.status in ('requested','confirmed')) as left from guidance g where slug = $1`, [slug],
      );
      if (!g || g.status !== "open") throw new Problem("This session has closed.");
      const [mine] = await run("select status from slot_requests where guidance_slug = $1 and user_id = $2", [slug, v.id]);
      if (mine?.status === "declined") throw new Problem("The professional couldn't take this one. Try another session.");
      if (mine && mine.status !== "done") {
        await run("delete from slot_requests where guidance_slug = $1 and user_id = $2", [slug, v.id]);
        return { mine: null };
      }
      if (mine) throw new Problem("You've already had this session.");
      if (g.pro_id === v.id) throw new Problem("This is your own session.");
      if (g.left <= 0) throw new Problem("All the slots are taken.");
      if (s(need, 500).length < 5) throw new Problem("Say in a line or two what you need.");
      await run("insert into slot_requests (guidance_slug, user_id, need) values ($1,$2,$3)", [slug, v.id, s(need, 500)]);
      await notify(run, g.pro_id, `@${v.handle} asked for a slot in “${g.title}”.`, "/me?tab=sessions");
      return { mine: "requested" as const };
    });
  });
}
export async function decideSlot(slug: string, handle: string, what: "confirmed" | "declined" | "done", link = "") {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await one("select title, field from guidance where slug = $1 and pro_id = $2", [slug, v.id]);
    if (!g) throw new Problem("Only the professional can do that.");
    if (what === "confirmed" && !isWebLink(s(link, 500))) throw new Problem("Add the call link. It starts with https://");
    const from = { confirmed: "requested", declined: "requested", done: "confirmed" }[what];
    if (!from) throw new Problem("That isn't possible.");
    const r = await one(
      `update slot_requests set status = $3::text, link = case when $3::text = 'confirmed' then $4::text else link end
       where guidance_slug = $1 and user_id = (select id from users where handle = $2) and status = $5 returning user_id`,
      [slug, handle, what, s(link, 500), from],
    );
    if (!r) throw new Problem("That request has changed. Refresh the page.");
    const text = { confirmed: `“${g.title}” is confirmed. Your call link is ready.`, declined: `“${g.title}”: the professional couldn't take this one.`, done: `How was “${g.title}”? Leave a short thank-you.` };
    await notify(q, r.user_id, text[what], "/me?tab=going");
  });
}
export async function sayThanks(slug: string, text: string) {
  return attempt(async () => {
    const v = await requireViewer();
    const t = s(text, 200);
    if (t.length < 3) throw new Problem("Write a few words first.");
    const r = await one("update slot_requests r set thanks = $3 from guidance g where g.slug = r.guidance_slug and r.guidance_slug = $1 and r.user_id = $2 and r.status = 'done' returning g.pro_id", [slug, v.id, t]);
    if (!r) throw new Problem("You can say thanks once the session is done.");
    await notify(q, r.pro_id, `@${v.handle} left you a thank-you note.`, routes.profile((await one("select handle from users where id = $1", [r.pro_id]))!.handle));
  });
}
