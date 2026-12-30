import type { Query } from "./db";
import samples from "./samples.json";

const HOURS: Record<string, number> = {
  "plant-500-saplings": 3,
  "saturday-reading-circle": 1.5,
  "blood-donation-camp-pune": 5,
  "dog-shelter-morning-shift": 2,
  "seniors-health-camp": 4,
  "clean-your-street": 1,
  "marina-beach-clean-up": 2,
  "online-maths-tutoring": 1,
  "tenant-rights-legal-desk": 3,
  "ngo-annual-accounts": 6,
};
const SLOT_HOURS: Record<string, number> = { "ask-a-doctor": 0.25, "tenant-consumer-rights": 0.33, "class-10-english": 1, "first-tax-return": 0.75 };

/** Puts in the sample listings from the design. `npm run db:clear-samples` takes them out again. */
export async function seedSamples(q: Query) {
  const ids: Record<string, string> = {};
  for (const [i, p] of (samples.profiles as any[]).entries()) {
    const [{ id }] = await q(
      `insert into users (handle, name, kind, city, bio, causes, field, profession, verified, sample, base_events, base_hours, base_crew, created_at)
       values ($1,$2,$3,$4,$5,$6::text::jsonb,$7,$8,$9,true,$10,$11,$12, now() - make_interval(mins => $13::int)) returning id`,
      [p.handle, p.name, p.kind, p.city, p.bio, JSON.stringify(p.causes), p.field ?? null, p.profession ?? null, !!p.verified, p.events, p.hours, p.crew, i],
    );
    ids[p.handle] = id;
  }
  for (const [i, p] of (samples.posts as any[]).entries()) {
    await q(
      `insert into posts (slug, host_id, title, summary, tasks, bring, cause, kind, mode, skill, place, city, country, lat, lng, pinned, area,
         when_text, duration, hours, base_going, needed, max, age, approval, image, image_alt, featured, sample, created_at)
       values ($1,$2,$3,$4,$5::text::jsonb,$6::text::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::text::jsonb,
         $18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,true, now() - make_interval(mins => $29::int))`,
      [
        p.slug, ids[p.host], p.title, p.summary, JSON.stringify(p.tasks), JSON.stringify(p.bring), p.cause, p.kind, p.mode, p.skill ?? null,
        p.place, p.city ?? null, p.city ? "India" : null, p.lat ?? null, p.lng ?? null, p.lat !== undefined, p.area ? JSON.stringify(p.area) : null,
        p.when, p.duration, HOURS[p.slug] ?? 1, p.going, p.needed, p.max, p.age, p.approval, p.image ?? null, p.imageAlt ?? null,
        samples.featured.includes(p.slug), i,
      ],
    );
    for (const [j, c] of (p.comments as any[]).entries()) {
      await q(
        `insert into comments (post_slug, user_id, guest_handle, body, created_at) values ($1,$2,$3,$4, now() - make_interval(mins => $5::int))`,
        [p.slug, ids[c.handle] ?? null, ids[c.handle] ? null : c.handle, c.text, 100 - j],
      );
    }
  }
  for (const [i, g] of (samples.guidance as any[]).entries()) {
    await q(
      `insert into guidance (slug, pro_id, title, field, when_text, length, hours, slots, base_taken, languages, sample, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text::jsonb,true, now() - make_interval(mins => $11::int))`,
      [g.slug, ids[g.pro], g.title, g.field, g.when, g.length, SLOT_HOURS[g.slug] ?? 0.5, g.slots, g.slots - g.slotsLeft, JSON.stringify(g.languages), i],
    );
  }
  for (const h of samples.highlights as any[]) {
    await q(
      `insert into highlights (slug, host_id, line, title, summary, achievements, cause, city, showed_up, hours_given, image, sample_hours_ago)
       values ($1,$2,$3,$4,$5,$6::text::jsonb,$7,$8,$9,$10,$11,$12)`,
      [h.slug, ids[h.host], h.line, h.title, h.summary, JSON.stringify(h.achievements), h.cause, h.city, h.showedUp, h.hoursGiven, h.image ?? null, h.hoursAgo],
    );
  }
}
