import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { CheckIn, Comments, EventActions, Report } from "@/components/event";
import { Avatar, ButtonLink, Container, DemoNote, PostImage, Progress, VerifiedBadge } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { causes, routes } from "@/lib/constants";
import { canRun, commentsOn, getPost, lastCheckIn } from "@/lib/queries";

const sharePhoto = (p: { image?: string; photo?: string }) => (p.photo ? [p.photo] : p.image ? [`/images/feed/${p.image}-3x2-1120.webp`] : undefined);
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPost((await params).slug, null);
  return p && p.status !== "hidden" ? { title: p.title, description: p.summary, openGraph: { title: p.title, description: p.summary, images: sharePhoto(p) } } : {};
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const v = await getViewer();
  const p = await getPost(slug, v?.id ?? null);
  if (!p || (p.status === "hidden" && !v?.isAdmin)) notFound();
  const [t, opp, fields, runs, comments, last] = await Promise.all([
    getTranslations("event"), getTranslations("opp"), getTranslations("skillFields"), v ? canRun(slug, v.id) : false, commentsOn(slug, v?.id ?? null), v ? lastCheckIn(slug, v.id) : null,
  ]);
  const now = Date.now();
  const over = !!p.endsAt && +p.endsAt < now;
  const open = p.status === "live" && !over;
  const inIt = p.mine === "going";
  const early = !!p.startsAt && now < +p.startsAt - 3600_000;
  const late = !!p.endsAt && now > +p.endsAt + 6 * 3600_000;
  const done = !!last && (p.kind === "event" || last.today);
  const rows: [string, string, string?][] = [
    [t("when"), p.when, p.duration],
    [t("where"), p.place, p.mode === "online" ? (inIt || runs ? undefined : t("onlineNote")) : p.mode === "area" ? t("areaNote") : undefined],
    [t("who"), opp(`age.${p.age}`), t("max", { max: p.max })],
    [t("how"), t(`approval.${p.approval}`)],
  ];
  const closed = { cancelled: "The organiser called this one off.", wrapped: "This one has wrapped up.", hidden: "This post has been taken down." }[p.status as "wrapped"] ?? (over ? "This one has wrapped up." : null);
  return (
    <Container className="pt-6 pb-24 sm:pb-32">
      <div className="mt-3 grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-x-14">
        <div className="min-w-0 lg:col-start-1">
          <PostImage post={p} crop="3x2" sizes="(min-width: 1024px) 720px, 92vw" className="aspect-[16/9] sm:rounded-[1.75rem]" priority />
          {p.demo && <DemoNote kind="event" className="mt-6" />}
          <ul className="mt-6 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
            <li className="rounded-full bg-mist px-3 py-1">{opp(`kind.${p.kind}`)}</li>
            <li className="rounded-full bg-mist px-3 py-1">{opp(`mode.${p.mode}`)}</li>
            {p.skill && <li className="rounded-full bg-skill-soft px-3 py-1 text-skill">{opp("needs", { field: p.skillOther || fields(`${p.skill}.name`) })}</li>}
          </ul>
          <h1 className="mt-4 text-5xl display text-ink sm:text-7xl">{p.title}</h1>
          <p className="mt-5 max-w-2xl text-xl break-words whitespace-pre-line text-muted">{p.summary}</p>
        </div>
        <div className="min-w-0 lg:col-start-1">
          {(p.tasks.length > 0 || p.bring.length > 0) && (
            <div className="grid gap-10 sm:grid-cols-2">
              {p.tasks.length > 0 && (
                <section aria-labelledby="tasks-heading">
                  <h2 className="text-2xl heading text-ink" id="tasks-heading">{t("tasks")}</h2>
                  <ul className="mt-3 space-y-2 text-lg text-ink">
                    {p.tasks.map((x) => <li key={x} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-brand" />{x}</li>)}
                  </ul>
                </section>
              )}
              {p.bring.length > 0 && (
                <section aria-labelledby="bring-heading">
                  <h2 className="text-2xl heading text-ink" id="bring-heading">{t("bring")}</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">{p.bring.map((x) => <li key={x} className="rounded-full border-2 border-line px-4 py-1.5 text-ink">{x}</li>)}</ul>
                </section>
              )}
            </div>
          )}
          <section aria-labelledby="comments-heading" className="mt-12 max-w-2xl scroll-mt-24" id="comments">
            <h2 className="text-2xl heading text-ink" id="comments-heading">{t("commentsHeading")}</h2>
            <Comments slug={slug} initial={comments} color={causes[p.cause].color} canHide={runs || !!v?.isAdmin} />
          </section>
        </div>
        <aside className="row-start-2 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div className="rounded-[1.75rem] bg-paper p-5 shadow-[0_18px_40px_-18px_rgb(29_21_55/0.35)] ring-1 ring-line sm:p-6">
            <p className="text-sm text-muted">{t("host")}</p>
            <Link className="mt-2 flex items-center gap-3 rounded-full pr-3 transition-colors hover:bg-mist" href={routes.profile(p.host.handle)}>
              <Avatar name={p.host.handle} color={causes[p.cause].color} className="size-12 text-lg" />
              <span className="leading-tight">
                <span className="block font-bold text-ink">{p.host.name} {p.host.verified && <VerifiedBadge kind={p.host.kind} />}</span>
                <span className="block text-sm text-muted">@{p.host.handle}</span>
              </span>
            </Link>
            <dl className="mt-5 divide-y divide-line border-y border-line">
              {rows.map(([label, value, note]) => (
                <div key={label} className="py-3">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="font-semibold text-ink">{value}</dd>
                  {note && <dd className="text-sm text-muted">{note}</dd>}
                </div>
              ))}
              {p.mode === "online" && (inIt || runs) && (
                <div className="py-3">
                  <dt className="text-sm text-muted">Joining link</dt>
                  <dd className="font-semibold break-all text-ink">
                    {p.onlineLink ? <a href={p.onlineLink} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{p.onlineLink}</a> : "The organiser hasn't added it yet."}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-5">
              {closed && <p className="mb-4 rounded-2xl bg-mist px-4 py-3 font-semibold text-ink">{closed}</p>}
              {runs ? (
                <>
                  <Progress going={p.going} needed={p.needed} />
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ButtonLink href={routes.manage(slug)} className="flex-1 whitespace-nowrap">Run this post</ButtonLink>
                    <ButtonLink href={routes.chat(slug)} look="outline" className="whitespace-nowrap">Group chat</ButtonLink>
                  </div>
                </>
              ) : (
                <>
                  <EventActions key={`${p.mine}-${p.going}`} post={{ slug, mine: p.mine, going: p.going, needed: p.needed }} open={open} />
                  {inIt && <ButtonLink href={routes.chat(slug)} look="outline" className="mt-3 w-full">Open the group chat</ButtonLink>}
                  {inIt && p.status === "live" && (done || !late) && <CheckIn slug={slug} online={p.mode === "online"} state={done ? "done" : early ? "early" : "open"} />}
                </>
              )}
            </div>
          </div>
          {!runs && <Report slug={slug} />}
        </aside>
      </div>
    </Container>
  );
}
