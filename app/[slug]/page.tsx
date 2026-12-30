import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { CrewButton } from "@/components/crew-button";
import { Avatar, ButtonLink, Container, PostCard, DemoNote, VerifiedBadge } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { causes, routes, skillFields } from "@/lib/constants";
import { certificatesOf, getProfile, postsBy, sessionsBy, showedUpFor, thanksFor } from "@/lib/queries";
import messages from "@/messages/en.json";

const legal = {
  terms: "terms", privacy: "privacy", "community-guidelines": "guidelines", "professional-volunteering-policy": "professional", "participation-disclaimer": "disclaimer",
} as const;
const legalKey = (slug: string) => (Object.hasOwn(legal, slug) ? legal[slug as keyof typeof legal] : null);
const handleOf = (slug: string) => {
  try {
    const s = decodeURIComponent(slug);
    return s.startsWith("@") ? s.slice(1).toLowerCase() : null;
  } catch {
    return null;
  }
};

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const key = legalKey(slug);
  if (key) return { title: messages.legal[key].title, description: messages.legal[key].intro };
  const handle = handleOf(slug);
  const p = handle && (await getProfile(handle, null));
  return p ? { title: `${p.name} (@${p.handle})`, description: p.bio || undefined, robots: p.minor ? { index: false, follow: false } : undefined } : {};
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const key = legalKey(slug);
  if (key) return <Legal page={key} />;
  const handle = handleOf(slug);
  if (!handle) notFound();
  return <ProfilePage handle={handle} />;
}

function Legal({ page }: { page: (typeof legal)[keyof typeof legal] }) {
  const t = messages.legal;
  const p = t[page];
  return (
    <Container className="pt-14 pb-24 sm:pt-20 sm:pb-32">
      <article className="max-w-prose">
        <h1 className="text-5xl display text-ink sm:text-6xl">{p.title}</h1>
        <p className="mt-5 text-xl text-muted">{p.intro}</p>
        <p className="mt-8 rounded-r-2xl border-l-4 border-brand bg-brand-soft px-4 py-3 text-ink">{t.draft}</p>
        {p.sections.map((s, i) => (
          <section key={s} aria-labelledby={`section-${i}`} className="mt-10">
            <h2 className="text-2xl heading text-ink" id={`section-${i}`}>{s}</h2>
            <p className="mt-2 text-muted">{t.toBeWritten}</p>
          </section>
        ))}
      </article>
    </Container>
  );
}

async function ProfilePage({ handle }: { handle: string }) {
  const v = await getViewer();
  const p = await getProfile(handle, v?.id ?? null);
  if (!p) notFound();
  const me = v?.id === p.id;
  const [t, opp, cause, field, skills, hosting, sessions, showedUp, certs, thanks] = await Promise.all([
    getTranslations("profile"), getTranslations("opp"), getTranslations("causes"), getTranslations("skillFields"), getTranslations("skills"),
    postsBy(p.id, v?.id ?? null), sessionsBy(p.id, v?.id ?? null), showedUpFor(p.id), certificatesOf(p.id), thanksFor(p.id),
  ]);
  const n = (x: number) => x.toLocaleString("en-IN");
  return (
    <>
      <div className="bg-mist">
        <Container className="flex flex-col gap-8 pt-10 pb-12 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar name={p.handle} color={causes[p.causes[0] ?? "other"].color} className="size-28 text-5xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <span className="rounded-full bg-paper px-3 py-1 text-ink">{p.profession ?? t(`kind.${p.kind}`)}</span>
                {p.verified && <span className="rounded-full bg-ink px-3 py-1 text-paper">✓ {opp(p.kind === "pro" ? "verifiedPro" : "verifiedOrg")}</span>}
              </div>
              <h1 className="mt-3 text-5xl display break-words text-ink sm:text-6xl">{p.name} {p.verified && <VerifiedBadge kind={p.kind} />}</h1>
              <p className="mt-1 text-lg text-muted">@{p.handle}{(!p.minor || me) && `, ${p.city}`}</p>
            </div>
          </div>
          {me ? <ButtonLink href="/me?tab=profile" look="outline">Edit your profile</ButtonLink> : <CrewButton handle={p.handle} kind={p.kind} start={p.mine} />}
        </Container>
      </div>
      <Container className="pt-10 pb-24 sm:pb-32">
        {p.demo && <DemoNote kind="profile" className="mb-10" />}
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
          <div>
            {p.bio && <p className="mb-7 text-xl text-ink">{p.bio}</p>}
            <dl className="grid grid-cols-3 gap-3">
              {(["events", "hours", "crew"] as const).map((k) => (
                <div key={k} className="rounded-3xl bg-mist p-4"><dd className="text-3xl display text-ink">{n(p.stats[k])}</dd><dt className="mt-1 text-sm text-muted">{t(`stats.${k}`)}</dt></div>
              ))}
            </dl>
            {p.causes.length > 0 && (
              <>
                <h2 className="mt-8 font-semibold text-ink">{t("causes")}</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {p.causes.map((c) => <li key={c} className="rounded-full border-2 border-line px-3.5 py-1.5 text-ink"><span aria-hidden="true">{causes[c].emoji} </span>{cause(c)}</li>)}
                </ul>
              </>
            )}
            {thanks.length > 0 && (
              <>
                <h2 className="mt-8 font-semibold text-ink">Thank-you notes</h2>
                <ul className="mt-3 space-y-2">{thanks.map((x, i) => <li key={i} className="rounded-3xl bg-skill-soft px-4 py-3 text-ink">“{x}”</li>)}</ul>
              </>
            )}
          </div>
          <div className="space-y-12">
            {sessions.length > 0 && (
              <section aria-labelledby="sessions-heading">
                <h2 className="text-3xl heading text-ink" id="sessions-heading">{t("sessions")}</h2>
                <ul className="mt-5 space-y-3">
                  {sessions.map((s) => (
                    <li key={s.slug} className="rounded-3xl bg-skill-soft p-5">
                      <p className="text-sm font-semibold text-skill"><span aria-hidden="true">{skillFields[s.field]} </span>{field(`${s.field}.name`)}</p>
                      <p className="mt-1 text-xl heading text-ink"><Link href={`${routes.skills}?field=${s.field}`} className="underline-offset-4 hover:underline">{s.title}</Link></p>
                      <p className="mt-1 text-muted">{s.when}, {s.length}. {skills("slots", { left: s.slotsLeft, total: s.slots })}.</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section aria-labelledby="hosting-heading">
              <h2 className="text-3xl heading text-ink" id="hosting-heading">{t("hosting")}</h2>
              {hosting.length > 0 ? <ul className="mt-5 grid gap-5 sm:grid-cols-2">{hosting.map((x) => <li key={x.slug}><PostCard post={x} /></li>)}</ul> : <p className="mt-3 text-muted">{t("nothingHosted")}</p>}
            </section>
            {showedUp.length > 0 && (
              <section aria-labelledby="showed-heading">
                <h2 className="text-3xl heading text-ink" id="showed-heading">Showed up for</h2>
                <ul className="mt-5 space-y-3">
                  {showedUp.map((x) => (
                    <li key={x.slug} className="flex items-center gap-3 text-lg text-ink">
                      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold">✓</span>
                      <Link href={routes.event(x.slug)} className="font-semibold underline-offset-4 hover:underline">{x.title}</Link>
                      <span className="ml-auto shrink-0 text-base text-muted">{hoursText(x.hours)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {certs.length > 0 && (
              <section aria-labelledby="certs-heading">
                <h2 className="text-3xl heading text-ink" id="certs-heading">Certificates</h2>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                  {certs.map((c) => (
                    <li key={c.id}>
                      <Link href={routes.certificate(c.id)} className="pop pop-lift block h-full rounded-3xl bg-brand-soft p-5 text-ink [--pop:4px]">
                        <span className="block text-xl heading">{c.title}</span>
                        <span className="mt-1 block text-sm text-muted">{hoursText(c.hours)}, signed by {c.signed_by}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </Container>
    </>
  );
}
const hoursText = (h: number) => `${Math.round(h * 100) / 100} ${h === 1 ? "hour" : "hours"}`;
