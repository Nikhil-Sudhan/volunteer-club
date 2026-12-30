import "server-only";
import type { Cause } from "./constants";
import { one, q, type Query } from "./db";
import type { Comment, Highlight, Post, Profile, Session } from "./types";

const file = (id: string | null) => (id ? `/api/files/${id}` : undefined);
const opt = <T>(v: T | null): T | undefined => v ?? undefined;

const POST = `select p.*, u.handle as h_handle, u.name as h_name, u.kind as h_kind, u.verified as h_verified,
    p.base_going + (select count(*)::int from signups s where s.post_slug = p.slug and s.status = 'going') as going,
    (select count(*)::int from comments c where c.post_slug = p.slug and not c.hidden) as n_comments,
    (select s.status from signups s where s.post_slug = p.slug and s.user_id = $1::uuid) as mine
  from posts p join users u on u.id = p.host_id`;
const LIVE = `p.status = 'live' and (p.ends_at is null or p.ends_at > now())`;

function toPost(r: any): Post {
  return {
    slug: r.slug, title: r.title, summary: r.summary, tasks: r.tasks, bring: r.bring, cause: r.cause, causeOther: opt(r.cause_other),
    kind: r.kind, mode: r.mode, skill: opt(r.skill), skillOther: opt(r.skill_other),
    host: { handle: r.h_handle, name: r.h_name, kind: r.h_kind, verified: r.h_verified },
    place: r.place, city: opt(r.city), country: opt(r.country), lat: opt(r.lat), lng: opt(r.lng), area: opt(r.area),
    when: r.when_text, duration: r.duration, going: r.going, needed: r.needed, max: r.max, age: r.age, approval: r.approval,
    image: opt(r.image), imageAlt: opt(r.image_alt), photo: file(r.photo_id), comments: r.n_comments, status: r.status, mine: opt(r.mine), demo: r.sample,
  };
}

export async function livePosts(viewer: string | null, limit = 300) {
  return (await q(`${POST} where ${LIVE} order by p.sample, p.created_at desc limit $2`, [viewer, limit])).map(toPost);
}
export async function feedPosts(viewer: string | null) {
  return (await q(`${POST} where ${LIVE} and (not p.sample or p.featured) order by p.sample, p.created_at desc limit 8`, [viewer])).map(toPost);
}
export async function getPost(slug: string, viewer: string | null) {
  const r = await one(`${POST} where p.slug = $2`, [viewer, slug]);
  return r && { ...toPost(r), hostId: r.host_id as string, onlineLink: r.online_link as string | null, startsAt: r.starts_at as Date | null, endsAt: r.ends_at as Date | null, pinned: r.pinned as boolean };
}
export async function postsBy(hostId: string, viewer: string | null, all = false) {
  return (await q(`${POST} where p.host_id = $2 ${all ? "" : `and ${LIVE}`} order by p.created_at desc limit 100`, [viewer, hostId])).map(toPost);
}
export async function postsFor(userId: string) {
  return (await q(`${POST} join signups g on g.post_slug = p.slug and g.user_id = $1::uuid where g.status <> 'declined' order by g.created_at desc limit 100`, [userId])).map(toPost);
}
/** Posts the person can run: their own, plus those of organisations they're a teammate of. */
export async function postsRunBy(userId: string) {
  return (
    await q(`${POST} where p.host_id = $1::uuid or p.host_id in (select org_id from teammates where user_id = $1::uuid) order by p.created_at desc limit 100`, [userId])
  ).map(toPost);
}
export async function canRun(slug: string, userId: string, run: Query = q) {
  const [r] = await run(
    `select 1 from posts p where p.slug = $1 and (p.host_id = $2::uuid or exists (select 1 from teammates t where t.org_id = p.host_id and t.user_id = $2::uuid))`,
    [slug, userId],
  );
  return !!r;
}

export async function commentsOn(slug: string, viewer: string | null): Promise<Comment[]> {
  return (
    await q(
      `select c.id, coalesce(u.handle, c.guest_handle) as handle, c.body, coalesce(c.user_id = p.host_id, false) as from_host, coalesce(c.user_id = $2::uuid, false) as mine
       from comments c join posts p on p.slug = c.post_slug left join users u on u.id = c.user_id
       where c.post_slug = $1 and not c.hidden order by c.created_at limit 500`,
      [slug, viewer],
    )
  ).map((r) => ({ id: r.id, handle: r.handle, text: r.body, fromHost: r.from_host, mine: r.mine }));
}

const PROFILE = `u.id, u.handle, u.name, u.kind, u.verified, u.city, u.bio, u.causes, u.field, u.profession, u.sample`;
const toProfile = (r: any): Profile => ({
  handle: r.handle, name: r.name, kind: r.kind, verified: r.verified, city: r.city, bio: r.bio, causes: r.causes, field: opt(r.field), profession: opt(r.profession), demo: r.sample,
});
/** People under 18 have a profile to share, but don't turn up in search. */
const ADULT = `(u.dob is null or u.dob <= now() - interval '18 years')`;
const escLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");
export async function findPeople(text: string): Promise<Profile[]> {
  const s = text.trim().toLowerCase().slice(0, 60);
  const at = s.startsWith("@");
  const term = escLike(at ? s.slice(1) : s);
  if (!term && !at) return [];
  return (
    await q(
      at
        ? `select ${PROFILE} from users u where u.handle like $1 and ${ADULT} order by u.sample, u.created_at desc limit 24`
        : `select ${PROFILE} from users u where (u.handle like $1 or lower(u.name) like $1) and ${ADULT} order by u.sample, u.created_at desc limit 24`,
      [at ? `${term}%` : `%${term}%`],
    )
  ).map(toProfile);
}

export async function getProfile(handle: string, viewer: string | null) {
  const r = await one(
    `select ${PROFILE},
       u.base_events + (select count(distinct c.post_slug)::int from checkins c where c.user_id = u.id)
         + (select count(*)::int from posts p where p.host_id = u.id and p.status = 'wrapped') as events,
       u.base_hours + (select coalesce(sum(c.hours), 0) from checkins c where c.user_id = u.id)
         + (select coalesce(sum(g.hours), 0) from slot_requests r join guidance g on g.slug = r.guidance_slug where g.pro_id = u.id and r.status = 'done')
         + case when u.kind = 'org' then (select coalesce(sum(c.hours), 0) from checkins c join posts p on p.slug = c.post_slug where p.host_id = u.id) else 0 end as hours,
       u.base_crew + (select count(*)::int from crew w where w.target_id = u.id and w.status = 'in') as crew,
       (select w.status from crew w where w.target_id = u.id and w.member_id = $2::uuid) as mine,
       coalesce(u.dob > now() - interval '18 years', false) as minor
     from users u where u.handle = $1`,
    [handle, viewer],
  );
  if (!r) return null;
  return {
    ...toProfile(r), id: r.id as string, minor: r.minor as boolean, mine: r.mine as "requested" | "in" | null,
    stats: { events: Number(r.events), hours: Math.round(Number(r.hours) * 10) / 10, crew: Number(r.crew) },
  };
}
export async function showedUpFor(userId: string) {
  return q<{ slug: string; title: string; hours: number }>(
    `select p.slug, p.title, sum(c.hours)::float8 as hours from checkins c join posts p on p.slug = c.post_slug
     where c.user_id = $1 and p.status <> 'hidden' group by p.slug, p.title order by max(c.created_at) desc limit 50`,
    [userId],
  );
}
export async function certificatesOf(userId: string) {
  return q<{ id: string; title: string; signed_by: string; hours: number }>("select id, title, signed_by, hours from certificates where user_id = $1 order by issued_at desc", [userId]);
}
export async function thanksFor(proId: string) {
  return (
    await q<{ thanks: string }>(
      `select r.thanks from slot_requests r join guidance g on g.slug = r.guidance_slug where g.pro_id = $1 and r.thanks is not null order by r.created_at desc limit 20`,
      [proId],
    )
  ).map((r) => r.thanks);
}

const SESSION = `select g.*, u.handle, u.name, u.profession,
    g.slots - g.base_taken - (select count(*)::int from slot_requests r where r.guidance_slug = g.slug and r.status in ('requested','confirmed')) as slots_left,
    (select r.status from slot_requests r where r.guidance_slug = g.slug and r.user_id = $1::uuid) as mine
  from guidance g join users u on u.id = g.pro_id`;
const toSession = (r: any): Session => ({
  slug: r.slug, title: r.title, field: r.field, when: r.when_text, length: r.length, slots: r.slots, slotsLeft: Math.max(0, r.slots_left),
  languages: r.languages, pro: { handle: r.handle, name: r.name, profession: r.profession ?? "" }, mine: opt(r.mine), demo: r.sample,
});
export async function openSessions(viewer: string | null) {
  return (await q(`${SESSION} where g.status = 'open' order by g.sample, g.created_at desc limit 200`, [viewer])).map(toSession);
}
export async function sessionsBy(proId: string, viewer: string | null) {
  return (await q(`${SESSION} where g.status = 'open' and g.pro_id = $2 order by g.created_at desc`, [viewer, proId])).map(toSession);
}

const HIGHLIGHT = `select h.*, u.sample, u.handle as h_handle, u.name as h_name, u.kind as h_kind, u.verified as h_verified,
    coalesce(h.sample_hours_ago, greatest(1, ceil(extract(epoch from now() - h.wrapped_at) / 3600)))::int as hours_ago
  from highlights h join users u on u.id = h.host_id`;
const toHighlight = (r: any): Highlight => ({
  slug: r.slug, line: r.line, title: r.title, summary: r.summary, achievements: r.achievements, cause: r.cause as Cause, city: r.city,
  hoursAgo: r.hours_ago, showedUp: r.showed_up, hoursGiven: r.hours_given, image: opt(r.image), photo: file(r.photo_id), demo: r.sample,
  host: { handle: r.h_handle, name: r.h_name, kind: r.h_kind, verified: r.h_verified },
});
export async function freshHighlights() {
  return (await q(`${HIGHLIGHT} where h.sample_hours_ago is not null or h.wrapped_at > now() - interval '12 hours' order by hours_ago limit 60`)).map(toHighlight);
}
export async function getHighlight(slug: string) {
  const r = await one(`${HIGHLIGHT} where h.slug = $1`, [slug]);
  return r && toHighlight(r);
}

/* Private pages */
export const lastCheckIn = (slug: string, userId: string) =>
  one<{ hours: number; today: boolean }>(
    "select hours, day = (now() at time zone 'Asia/Kolkata')::date as today from checkins where post_slug = $1 and user_id = $2 order by day desc limit 1", [slug, userId],
  );
export type Person = { handle: string; name: string; status: string; age: number | null; days: number; hours: number; km: number | null; photo_id: string | null; certified: boolean };
export const peopleIn = (slug: string) =>
  q<Person>(
    `select u.handle, u.name, s.status, case when u.dob > now() - interval '18 years' then date_part('year', age(u.dob))::int end as age,
       count(c.id)::int as days, coalesce(sum(c.hours), 0)::float8 as hours, max(c.km) as km, (array_agg(c.photo_id order by c.day desc) filter (where c.photo_id is not null))[1] as photo_id,
       exists (select 1 from certificates x where x.user_id = u.id and x.source = s.post_slug and x.kind = 'event') as certified
     from signups s join users u on u.id = s.user_id left join checkins c on c.post_slug = s.post_slug and c.user_id = s.user_id
     where s.post_slug = $1 and s.status <> 'declined' group by u.id, s.status, s.created_at, s.post_slug order by s.created_at`,
    [slug],
  );
export const crewOf = (userId: string) =>
  q<{ handle: string; name: string; status: string; city: string }>(
    "select u.handle, u.name, w.status, u.city from crew w join users u on u.id = w.member_id where w.target_id = $1 order by w.status desc, w.created_at desc limit 300", [userId],
  );
export const teamOf = (orgId: string) =>
  q<{ handle: string; name: string }>("select u.handle, u.name from teammates t join users u on u.id = t.user_id where t.org_id = $1 order by t.created_at", [orgId]);
export const unseenNotices = (userId: string) => q<{ id: string; body: string; href: string }>("select id::text as id, body, href from notices where user_id = $1 and not seen order by id desc limit 30", [userId]);
export const mySlots = (userId: string) =>
  q<{ slug: string; title: string; when_text: string; status: string; link: string | null; thanks: string | null; handle: string; name: string }>(
    `select g.slug, g.title, g.when_text, r.status, r.link, r.thanks, u.handle, u.name from slot_requests r join guidance g on g.slug = r.guidance_slug join users u on u.id = g.pro_id
     where r.user_id = $1 order by r.created_at desc limit 50`, [userId],
  );
export const slotRequests = (proId: string) =>
  q<{ slug: string; handle: string; name: string; need: string; status: string; link: string | null }>(
    `select r.guidance_slug as slug, u.handle, u.name, r.need, r.status, r.link from slot_requests r join guidance g on g.slug = r.guidance_slug join users u on u.id = r.user_id
     where g.pro_id = $1 and r.status <> 'declined' order by r.created_at`, [proId],
  );
export const offeredBy = (proId: string) => q<{ slug: string; title: string; when_text: string; length: string; slots: number; status: string }>("select slug, title, when_text, length, slots, status from guidance where pro_id = $1 order by created_at desc", [proId]);
export const lastVerification = (userId: string) => one<{ status: string }>("select status from verifications where user_id = $1 order by created_at desc limit 1", [userId]);
export const ownDetails = (userId: string) =>
  one<{ name: string; city: string; bio: string; causes: Cause[]; darpan: string | null; profession: string | null; has_password: boolean }>(
    "select name, city, bio, causes, darpan, profession, password_hash is not null as has_password from users where id = $1", [userId],
  );
export const getCertificate = (id: string) =>
  one<{ id: string; holder: string; title: string; signed_by: string; hours: number; thanks: string[]; kind: string; issued: string; handle: string; source: string }>(
    `select c.id, c.holder, c.title, c.signed_by, c.hours, c.thanks, c.kind, c.source, to_char(c.issued_at at time zone 'Asia/Kolkata', 'FMDD FMMonth YYYY') as issued, u.handle
     from certificates c join users u on u.id = c.user_id where c.id = $1`, [id],
  );
export const adminQueue = async () => ({
  verifications: await q<{ id: string; note: string; file_id: string | null; handle: string; name: string; kind: string; profession: string | null; darpan: string | null }>(
    "select v.id, v.note, v.file_id, u.handle, u.name, u.kind, u.profession, u.darpan from verifications v join users u on u.id = v.user_id where v.status = 'waiting' order by v.created_at",
  ),
  reports: await q<{ id: string; reason: string; slug: string; title: string; status: string; by: string }>(
    "select r.id, r.reason, p.slug, p.title, p.status, u.handle as by from reports r join posts p on p.slug = r.post_slug join users u on u.id = r.user_id where r.status = 'open' order by r.created_at",
  ),
});
export const parentRequest = async (hash: string) => (await one("select payload from pending where id = $1 and purpose = 'join' and expires_at > now()", [hash]))?.payload as { name: string; slug: string } | undefined;
