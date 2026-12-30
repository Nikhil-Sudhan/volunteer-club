"use server";
import { randomInt } from "node:crypto";
import { attempt, limit, notify, Problem, requireViewer, sha, token, type Viewer } from "@/lib/auth";
import { isCause, isSkill, routes, type Cause } from "@/lib/constants";
import { one, q, tx, type Query } from "@/lib/db";
import { checkDraft, type Draft } from "@/lib/draft";
import { appUrl, sendMail } from "@/lib/email";
import { findCity, findPlace, kmBetween, placeLabel, type LatLng } from "@/lib/places";
import { canRun, commentsOn, findPeople } from "@/lib/queries";
import type { Comment, JoinStatus } from "@/lib/types";
import { hoursFrom, isWebLink, lines } from "@/lib/validate";
import messages from "@/messages/en.json";

const GOING = "base_going + (select count(*)::int from signups s where s.post_slug = posts.slug and s.status = 'going')";

async function lockPost(run: Query, slug: string) {
  // Lock first, then count, so two people can't both take the last place.
  await run("select 1 from posts where slug = $1 for update", [slug]);
  const [p] = await run(`select *, ${GOING} as going, ends_at is not null and ends_at < now() as over from posts where slug = $1`, [slug]);
  if (!p || p.status === "hidden") throw new Problem("This post is no longer here.");
  return p;
}
async function requireRunner(slug: string) {
  const v = await requireViewer();
  if (!(await canRun(slug, v.id))) throw new Problem("Only the organiser can do that.");
  return v;
}

/** Works out where a new person lands: in, waiting for the organiser, or on the waiting list. */
async function placeSignup(run: Query, p: any, userId: string, name: string): Promise<JoinStatus> {
  const status: JoinStatus = p.approval === "manual" ? "pending" : p.going < p.max ? "going" : "waitlist";
  await run(
    `insert into signups (post_slug, user_id, status) values ($1,$2,$3) on conflict (post_slug, user_id) do update set status = excluded.status, created_at = now()`,
    [p.slug, userId, status],
  );
  if (status === "pending") await notify(run, p.host_id, `${name} wants to join “${p.title}”.`, routes.manage(p.slug));
  return status;
}
async function fillFromWaitlist(run: Query, slug: string) {
  const [p] = await run(`select *, ${GOING} as going from posts where slug = $1`, [slug]);
  const free = p.max - p.going;
  if (p.status !== "live" || free <= 0) return;
  const next = await run("select user_id from signups where post_slug = $1 and status = 'waitlist' order by created_at limit $2", [slug, free]);
  for (const n of next) {
    await run("update signups set status = 'going' where post_slug = $1 and user_id = $2", [slug, n.user_id]);
    await notify(run, n.user_id, `A place opened up. You're in for “${p.title}”.`, routes.event(slug));
  }
}

export async function toggleJoin(slug: string) {
  return attempt<{ status: JoinStatus | null; note: string; shownLink?: string }>(async () => {
    const v = await requireViewer();
    await limit(`join:${v.id}`, 60, 60);
    const minor = v.age !== null && v.age < 18;
    const out = await tx(async (run) => {
      const p = await lockPost(run, slug);
      const [mine] = await run("select status from signups where post_slug = $1 and user_id = $2", [slug, v.id]);
      if (mine?.status === "declined") throw new Problem("The organiser couldn't take you on this one. There are plenty more to join.");
      if (mine) {
        const [done] = await run("select 1 from checkins where post_slug = $1 and user_id = $2", [slug, v.id]);
        if (done) throw new Problem("You've already checked in, so you can't leave this one.");
        await run("delete from signups where post_slug = $1 and user_id = $2", [slug, v.id]);
        if (mine.status === "going") await fillFromWaitlist(run, slug);
        return { status: null, note: "You're out. Your place is free for someone else." };
      }
      if (p.host_id === v.id) throw new Problem("You're hosting this one, so you're already in.");
      if (p.status !== "live" || p.over) throw new Problem("This one has wrapped up.");
      if (v.age !== null && p.age === "18" && v.age < 18) throw new Problem("This one is for people 18 and older.");
      if (v.age !== null && p.age === "16" && v.age < 16) throw new Problem("This one is for people 16 and older.");
      if (minor) {
        if (!v.parentEmail) throw new Problem("We need a parent's email on your account first.");
        await run("insert into signups (post_slug, user_id, status) values ($1,$2,'parent')", [slug, v.id]);
        return { status: "parent" as const, note: "Nearly there. We've asked your parent to approve.", ask: p };
      }
      const status = await placeSignup(run, p, v.id, v.name);
      const note = { going: "You're in! It's on your profile page.", pending: "Request sent. The organiser confirms each volunteer.", waitlist: "It's full, so you're on the waiting list." }[status as "going"];
      return { status, note };
    });
    if (!("ask" in out) || !out.ask) return { status: out.status, note: out.note };
    const { ask, ...rest } = out;
    const link = await askParent(v, ask);
    return link ? { ...rest, note: "Nearly there. A parent needs to approve.", shownLink: link } : rest;
  });
}

async function askParent(v: Viewer, p: any) {
  const id = token(24);
  await q("insert into pending (id, purpose, email, payload, expires_at) values ($1, 'join', $2, $3::text::jsonb, now() + interval '14 days')", [
    sha(id), v.parentEmail, JSON.stringify({ user: v.id, name: v.name, slug: p.slug }),
  ]);
  const href = `${appUrl()}/approve/${id}`;
  const sent = await sendMail({
    to: v.parentEmail!, subject: `${v.name} would like to join “${p.title}”`,
    intro: `${v.name} tapped “I'm in” for “${p.title}”, ${p.when_text}, ${p.place}. Because they're under 18, they need your OK first.`,
    button: { label: "Read about it and decide", href }, outro: "If you do nothing, they won't be signed up.",
  });
  return sent ? undefined : `/approve/${id}`;
}

export async function decideAsParent(id: string, yes: boolean) {
  return attempt<{ status: JoinStatus | null }>(async () =>
    tx(async (run) => {
      const [row] = await run("delete from pending where id = $1 and purpose = 'join' and expires_at > now() returning payload", [sha(String(id))]);
      if (!row) throw new Problem("This link has already been used or has expired.");
      const { user, name, slug } = row.payload;
      const p = await lockPost(run, slug);
      const [mine] = await run("select status from signups where post_slug = $1 and user_id = $2", [slug, user]);
      if (mine?.status !== "parent") throw new Problem("This request was withdrawn.");
      if (!yes || p.status !== "live" || p.over) {
        await run("delete from signups where post_slug = $1 and user_id = $2", [slug, user]);
        await notify(run, user, yes ? `“${p.title}” wrapped up before your parent approved.` : `Your parent said no to “${p.title}” this time.`, routes.event(slug));
        return { status: null };
      }
      const status = await placeSignup(run, p, user, name);
      await notify(run, user, status === "going" ? `Your parent approved. You're in for “${p.title}”.` : `Your parent approved “${p.title}”. It's now with the organiser.`, routes.event(slug));
      return { status };
    }),
  );
}

export async function decideSignup(slug: string, handle: string, yes: boolean) {
  return attempt<{ status: JoinStatus }>(async () => {
    await requireRunner(slug);
    return tx(async (run) => {
      const p = await lockPost(run, slug);
      const [s] = await run("select s.status, s.user_id from signups s join users u on u.id = s.user_id where s.post_slug = $1 and u.handle = $2", [slug, handle]);
      if (!s || s.status === "parent") throw new Problem("That request isn't there any more.");
      const status: JoinStatus = !yes ? "declined" : p.going < p.max || s.status === "going" ? "going" : "waitlist";
      await run("update signups set status = $3 where post_slug = $1 and user_id = $2", [slug, s.user_id, status]);
      if (s.status === "going" && !yes) await fillFromWaitlist(run, slug);
      const text = { going: `You're confirmed for “${p.title}”.`, waitlist: `You're on the waiting list for “${p.title}”.`, declined: `The organiser of “${p.title}” couldn't take you this time.` };
      if (status !== s.status) await notify(run, s.user_id, text[status as "going"], routes.event(slug));
      return { status };
    });
  });
}

export async function addComment(slug: string, text: string) {
  return attempt<{ comments: Comment[] }>(async () => {
    const v = await requireViewer();
    const body = String(text).trim().slice(0, 500);
    if (!body) throw new Problem("Write something first.");
    await limit(`comment:${v.id}`, 20, 10);
    const p = await one("select host_id, title from posts where slug = $1 and status <> 'hidden'", [slug]);
    if (!p) throw new Problem("This post is no longer here.");
    await q("insert into comments (post_slug, user_id, body) values ($1,$2,$3)", [slug, v.id, body]);
    if (p.host_id !== v.id) await notify(q, p.host_id, `@${v.handle} commented on “${p.title}”.`, `${routes.event(slug)}#comments`);
    return { comments: await commentsOn(slug, v.id) };
  });
}
export async function hideComment(id: string) {
  return attempt<{ comments: Comment[] }>(async () => {
    const v = await requireViewer();
    const c = await one("select post_slug, user_id from comments where id = $1", [id]);
    if (!c || (c.user_id !== v.id && !v.isAdmin && !(await canRun(c.post_slug, v.id)))) throw new Problem("Only the organiser or the person who wrote it can hide that.");
    await q("update comments set hidden = true where id = $1", [id]);
    return { comments: await commentsOn(c.post_slug, v.id) };
  });
}
export async function reportPost(slug: string, reason: string) {
  return attempt(async () => {
    const v = await requireViewer();
    const r = String(reason).trim().slice(0, 500);
    if (r.length < 5) throw new Problem("Say in a few words what's wrong.");
    await limit(`report:${v.id}`, 10, 60);
    await q("insert into reports (post_slug, user_id, reason) values ($1,$2,$3) on conflict (post_slug, user_id) do update set reason = excluded.reason, status = 'open'", [slug, v.id, r]);
  });
}

const IST = "+05:30";
export async function publishPost(d: Draft, photoId: string | null) {
  return attempt<{ slug: string }>(async () => {
    const v = await requireViewer();
    if (v.age !== null && v.age < 18) throw new Problem("Hosts need to be 18 or older. You can still join other people's events.");
    const t = messages.wizard.errors;
    const bad = [0, 1, 2, 3].flatMap((step) => Object.values(checkDraft(d, step)));
    if (bad.length) throw new Problem(t[bad[0]]);
    await limit(`post:${v.id}`, 10, 60 * 24);

    const s = (x: unknown, max: number) => String(x ?? "").trim().slice(0, max);
    const skills = d.type === "skills";
    const campaign = d.type === "campaign";
    const mode = d.type === "online" ? "online" : d.where;
    if (!["venue", "area", "online"].includes(mode) || (skills ? !isSkill(d.skill) : !isCause(d.cause) || d.cause === "skills")) throw new Problem("Something in the post isn't right. Go back and check it.");
    const cause: Cause = skills ? "skills" : (d.cause as Cause);
    let startsAt: string | null = null, endsAt: string | null = null, when = s(d.schedule, 120);
    const hours = hoursFrom(d.duration || (campaign ? d.schedule : ""));
    if (!campaign) {
      const timed = /^\d{2}:\d{2}$/.test(d.time);
      const start = new Date(`${d.date}T${timed ? d.time : "00:00"}:00${IST}`);
      if (Number.isNaN(+start)) throw new Problem(t.date);
      const end = new Date(+start + (timed ? hours : 24) * 3600_000);
      if (+end < Date.now()) throw new Problem("That date has already passed. Pick one that's coming up.");
      [startsAt, endsAt] = [start.toISOString(), end.toISOString()];
      const day = start.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
      const [h, m] = d.time.split(":").map(Number);
      when = timed ? `${day}, ${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}` : day;
    }
    const known = mode === "venue" ? findCity(d.city) : undefined;
    const centre = mode === "area" && d.areaSize !== "place" ? findPlace(d.areaCentre.split(",").pop()) : undefined;
    const chosen = mode === "area" ? (d.areaSize === "place" ? findPlace(d.areaPlace?.name) : centre) : undefined;
    if (mode === "area" && d.areaSize === "place" && !chosen) throw new Problem(t.place);
    const place =
      mode === "online" ? "Online"
      : mode === "venue" ? `${s(d.address, 160)}, ${known?.name ?? s(d.city, 60)}`
      : d.areaSize === "place" ? placeLabel(chosen!)
      : `${messages.wizard.when.areas[d.areaSize]}, ${s(d.areaCentre, 100)}`;
    const photo = photoId ? await one("select id from files where id = $1 and owner_id = $2 and kind = 'post'", [photoId, v.id]) : undefined;
    const base = s(d.title, 80).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "post";
    const slug = `${base}-${randomInt(36 ** 3, 36 ** 4).toString(36)}`;
    await q(
      `insert into posts (slug, host_id, title, summary, tasks, bring, cause, cause_other, kind, mode, skill, skill_other, place, city, country, lat, lng, area,
         when_text, starts_at, ends_at, duration, hours, needed, max, age, approval, photo_id, image_alt)
       values ($1,$2,$3,$4,$5::text::jsonb,$6::text::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::text::jsonb,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)`,
      [
        slug, v.id, s(d.title, 80), s(d.summary, 1500), JSON.stringify(lines(d.tasks).slice(0, 20).map((l) => l.slice(0, 200))), JSON.stringify(lines(d.bring).slice(0, 20).map((l) => l.slice(0, 100))),
        cause, cause === "other" ? s(d.causeOther, 60) : null, campaign ? "campaign" : "event", mode, skills ? d.skill : null, skills && d.skill === "other" ? s(d.skillOther, 60) : null,
        place, mode === "venue" ? (known?.name ?? s(d.city, 60)) : null, known?.country ?? null, known?.lat ?? null, known?.lng ?? null,
        chosen ? JSON.stringify({ name: chosen.name, type: chosen.type, within: chosen.within, country: chosen.country }) : null,
        when, startsAt, endsAt, s(d.duration, 80), hours, Number(d.needed), Number(d.maxPeople), ["all", "guardian", "16", "18"].includes(d.age) ? d.age : "18",
        d.approval === "manual" ? "manual" : "auto", photo?.id ?? null, photo ? s(d.title, 80) : null,
      ],
    );
    return { slug };
  });
}

export async function setOnlineLink(slug: string, link: string) {
  return attempt(async () => {
    await requireRunner(slug);
    const l = String(link).trim();
    if (l && !isWebLink(l)) throw new Problem("Use a full link that starts with https://");
    await q("update posts set online_link = $2 where slug = $1", [slug, l || null]);
  });
}
export async function pinVenue(slug: string, at: LatLng) {
  return attempt(async () => {
    await requireRunner(slug);
    if (!Number.isFinite(at?.lat) || !Number.isFinite(at?.lng) || Math.abs(at.lat) > 90 || Math.abs(at.lng) > 180) throw new Problem("We couldn't read your location.");
    await q("update posts set lat = $2, lng = $3, pinned = true where slug = $1 and mode = 'venue'", [slug, at.lat, at.lng]);
  });
}
export async function cancelPost(slug: string) {
  return attempt(async () => {
    await requireRunner(slug);
    await tx(async (run) => {
      const p = await lockPost(run, slug);
      if (p.status !== "live") throw new Problem("This one is already closed.");
      await run("update posts set status = 'cancelled' where slug = $1", [slug]);
      for (const s of await run("select user_id from signups where post_slug = $1 and status <> 'declined'", [slug]))
        await notify(run, s.user_id, `“${p.title}” has been called off by the organiser.`, routes.event(slug));
    });
  });
}

export async function checkIn(slug: string, at: LatLng | null, photoId: string | null) {
  return attempt<{ hours: number }>(async () => {
    const v = await requireViewer();
    const p = await one(
      `select p.*, s.status as mine, (now() at time zone 'Asia/Kolkata')::date::text as today,
         starts_at is not null and now() < starts_at - interval '1 hour' as early, ends_at is not null and now() > ends_at + interval '6 hours' as late
       from posts p left join signups s on s.post_slug = p.slug and s.user_id = $2 where p.slug = $1`,
      [slug, v.id],
    );
    if (!p || p.mine !== "going") throw new Problem("Only confirmed volunteers can check in.");
    if (p.status !== "live") throw new Problem("Check-in is closed for this one.");
    if (p.early) throw new Problem("Check-in opens an hour before the start.");
    if (p.late) throw new Problem("Check-in has closed. Ask the organiser to add your hours.");
    let km: number | null = null;
    if (p.mode !== "online") {
      const photo = photoId && (await one("select id from files where id = $1 and owner_id = $2 and kind = 'checkin'", [photoId, v.id]));
      if (!photo) throw new Problem("Add a photo from the spot to check in.");
      if (!at || !Number.isFinite(at.lat) || !Number.isFinite(at.lng)) throw new Problem("Turn on location so we can confirm you're there.");
      if (p.mode === "venue" && p.lat !== null) {
        km = kmBetween(at, { lat: p.lat, lng: p.lng });
        // An exact pin needs you within 1 km. Without one we only know the city, so we allow its surroundings.
        if (km > (p.pinned ? 1 : 60)) throw new Problem(`You look about ${km < 10 ? km.toFixed(1) : Math.round(km)} km away. Check in once you're at the venue.`);
      }
      await q("update files set post_slug = $2 where id = $1", [photoId, slug]);
    }
    const [row] = await q(
      `insert into checkins (post_slug, user_id, day, hours, km, photo_id)
       select $1::text,$2::uuid,$3::text::date,$4::float8,$5::float8,$6::uuid where $7::boolean or not exists (select 1 from checkins where post_slug = $1::text and user_id = $2::uuid)
       on conflict do nothing returning id`,
      [slug, v.id, p.today, p.hours, km, p.mode === "online" ? null : photoId, p.kind === "campaign"],
    );
    if (!row) throw new Problem(p.kind === "campaign" ? "You've already checked in today." : "You're already checked in.");
    await notify(q, p.host_id, `${v.name} checked in at “${p.title}”.`, routes.manage(slug));
    return { hours: p.hours };
  });
}
/** Lets the organiser fix the hours for someone's visit, add a missed one, or remove it with 0. */
export async function setHours(slug: string, handle: string, value: string) {
  return attempt(async () => {
    const hours = String(value).trim() === "" ? NaN : Number(value);
    await requireRunner(slug);
    if (!Number.isFinite(hours) || hours < 0 || hours > 500) throw new Problem("Enter hours between 0 and 500.");
    await tx(async (run) => {
      const [u] = await run("select u.id from signups s join users u on u.id = s.user_id where s.post_slug = $1 and u.handle = $2 and s.status = 'going'", [slug, handle]);
      if (!u) throw new Problem("That person isn't on the list.");
      const days = await run("select id from checkins where post_slug = $1 and user_id = $2 order by day", [slug, u.id]);
      if (hours === 0) await run("delete from checkins where post_slug = $1 and user_id = $2", [slug, u.id]);
      else if (!days.length) await run("insert into checkins (post_slug, user_id, day, hours) values ($1,$2,(now() at time zone 'Asia/Kolkata')::date,$3)", [slug, u.id, hours]);
      else await run("update checkins set hours = $3::float8 / $4::int where post_slug = $1 and user_id = $2", [slug, u.id, hours, days.length]);
    });
  });
}

export async function wrapUp(slug: string, line: string, summary: string, done: string) {
  return attempt<{ highlight: string }>(async () => {
    await requireRunner(slug);
    const l = String(line).trim().replace(/\.$/, "").slice(0, 90);
    const text = String(summary).trim().slice(0, 400);
    const achievements = lines(String(done)).slice(0, 8).map((x) => x.slice(0, 120));
    if (l.length < 5) throw new Problem("Say in a few words what you got done.", { fields: { line: "Say in a few words what you got done." } });
    if (!achievements.length) throw new Problem("Add at least one thing that got done.", { fields: { done: "Add at least one thing that got done." } });
    return tx(async (run) => {
      const p = await lockPost(run, slug);
      if (p.status !== "live") throw new Problem("This one is already closed.");
      if (p.starts_at && new Date(p.starts_at) > new Date()) throw new Problem("It hasn't started yet.");
      const [n] = await run("select count(distinct user_id)::int as people, coalesce(round(sum(hours)), 0)::int as hours from checkins where post_slug = $1", [slug]);
      if (!n.people) throw new Problem("Nobody has checked in yet. Add hours for the people who came, then wrap up.");
      await run("update posts set status = 'wrapped' where slug = $1", [slug]);
      await run(
        `insert into highlights (slug, post_slug, host_id, line, title, summary, achievements, cause, city, showed_up, hours_given, image, photo_id)
         values ($1,$1,$2,$3,$4,$5,$6::text::jsonb,$7,$8,$9,$10,$11,$12)`,
        [slug, p.host_id, l, p.title, text || p.summary, JSON.stringify(achievements), p.cause, p.city ?? p.area?.name ?? "Online", n.people, n.hours, p.image, p.photo_id],
      );
      return { highlight: slug };
    });
  });
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCertId = () => `TVC-${Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;
export async function signCertificates(slug: string) {
  return attempt<{ signed: number }>(async () => {
    await requireRunner(slug);
    const people = await q(
      `select u.id, u.name, p.title, h.name as host, sum(c.hours)::float8 as hours from checkins c join users u on u.id = c.user_id join posts p on p.slug = c.post_slug join users h on h.id = p.host_id
       where c.post_slug = $1 group by u.id, u.name, p.title, h.name`,
      [slug],
    );
    if (!people.length) throw new Problem("Certificates go to people who checked in. Nobody has yet.");
    let signed = 0;
    for (const u of people) {
      const [c] = await q(
        `insert into certificates (id, user_id, source, kind, holder, title, signed_by, hours) values ($1,$2,$3,'event',$4,$5,$6,$7)
         on conflict (user_id, kind, source) do update set hours = excluded.hours, issued_at = now() where certificates.hours <> excluded.hours returning id`,
        [newCertId(), u.id, slug, u.name, u.title, u.host, u.hours],
      );
      if (c) {
        signed++;
        await notify(q, u.id, `Your certificate for “${u.title}” is signed.`, routes.certificate(c.id));
      }
    }
    return { signed };
  });
}
export async function skillsCertificate(slug: string) {
  return attempt<{ id: string }>(async () => {
    const v = await requireViewer();
    const g = await one(
      `select g.title, g.hours, count(r.*)::int as n, coalesce(jsonb_agg(r.thanks) filter (where r.thanks is not null), '[]') as thanks
       from guidance g join slot_requests r on r.guidance_slug = g.slug and r.status = 'done' where g.slug = $1 and g.pro_id = $2 group by g.slug`,
      [slug, v.id],
    );
    if (!g) throw new Problem("Finish at least one session first.");
    const [c] = await q(
      `insert into certificates (id, user_id, source, kind, holder, title, signed_by, hours, thanks) values ($1,$2,$3,'skills',$4,$5,'The Volunteer Club',$6,$7::text::jsonb)
       on conflict (user_id, kind, source) do update set hours = excluded.hours, thanks = excluded.thanks, issued_at = now() returning id`,
      [newCertId(), v.id, slug, v.name, g.title, Math.round(g.hours * g.n * 100) / 100, JSON.stringify(g.thanks.slice(0, 3))],
    );
    return { id: c.id };
  });
}

export async function sendMessage(slug: string, text: string) {
  return attempt(async () => {
    const v = await requireViewer();
    const body = String(text).trim().slice(0, 1000);
    if (!body) throw new Problem("Write something first.");
    await limit(`chat:${v.id}`, 40, 5);
    const inIt = await one("select 1 from signups where post_slug = $1 and user_id = $2 and status = 'going'", [slug, v.id]);
    if (!inIt && !(await canRun(slug, v.id))) throw new Problem("The chat opens once you're confirmed.");
    await q("insert into messages (post_slug, user_id, body) values ($1,$2,$3)", [slug, v.id, body]);
  });
}
export async function searchPeople(text: string) {
  return findPeople(String(text));
}
