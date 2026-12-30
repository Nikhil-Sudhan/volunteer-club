import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Avatar, Container, DemoNote, popButton, PostImage, VerifiedBadge } from "@/components/ui";
import { causes, routes } from "@/lib/constants";
import { getHighlight } from "@/lib/queries";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const h = await getHighlight((await params).slug);
  return h ? { title: h.title, description: h.summary } : {};
}
export default async function Page({ params }: Props) {
  const h = await getHighlight((await params).slug);
  if (!h) notFound();
  const t = await getTranslations("highlights");
  const cause = await getTranslations("causes");
  const n = (x: number) => x.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  const { emoji, color } = causes[h.cause];
  const days = Math.floor(h.hoursAgo / 24);
  return (
    <Container className="pt-4 pb-24 sm:pb-32">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-14">
        <div className="min-w-0">
          {h.demo && <DemoNote kind="highlight" className="mb-6" />}
          <div className="flex flex-wrap items-center gap-2.5 text-sm font-semibold">
            <span className="rounded-full border-2 border-ink bg-brand-field px-3 py-1 text-ink">{h.hoursAgo < 48 ? t("ago", { hours: h.hoursAgo }) : `Wrapped up ${days} days ago`}</span>
            <span className="rounded-full bg-mist px-3 py-1 text-ink"><span aria-hidden="true">{emoji} </span>{cause(h.cause)}</span>
          </div>
          <h1 className="mt-5 text-5xl display text-ink sm:text-7xl">{h.title}</h1>
          <p className="mt-5 max-w-2xl text-xl text-muted">{h.summary}</p>
          <Link className="mt-6 inline-flex items-center gap-3 rounded-full py-1 pr-4 transition-colors hover:bg-mist" href={routes.profile(h.host.handle)}>
            <Avatar name={h.host.handle} color={color} className="size-11 text-base" />
            <span className="leading-tight">
              <span className="flex items-center gap-1.5 font-bold text-ink">@{h.host.handle}{h.host.verified && <VerifiedBadge kind={h.host.kind} />}</span>
              <span className="text-sm text-muted">{h.city}</span>
            </span>
          </Link>
          <h2 className="mt-12 text-3xl heading text-ink">{t("stats")}</h2>
          <dl className="mt-5 grid grid-cols-3 gap-3 sm:gap-5">
            {([[h.showedUp, t("showedUp")], [h.hoursGiven, t("hoursGiven")], [h.hoursGiven / Math.max(1, h.showedUp), t("peopleEach")]] as const).map(([x, label], i) => (
              <div key={label} className={`pop rounded-3xl p-4 sm:p-5 ${i ? "bg-paper" : "bg-brand-field"}`}>
                <dd className="text-4xl display text-ink sm:text-6xl">{n(x)}</dd>
                <dt className="mt-1 text-sm leading-tight text-ink sm:text-base">{label}</dt>
              </div>
            ))}
          </dl>
          <h2 className="mt-12 text-3xl heading text-ink">{t("achievements")}</h2>
          <ul className="mt-5 space-y-3.5">
            {h.achievements.map((a) => (
              <li key={a} className="pop flex items-center gap-3.5 rounded-2xl bg-paper px-4 py-3.5 text-lg font-semibold text-ink [--pop:4px]">
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold">✓</span>{a}
              </li>
            ))}
          </ul>
          <div className="mt-11 flex flex-wrap items-center gap-x-5 gap-y-4">
            <Link className={popButton} href={routes.profile(h.host.handle)}>{t("hostNext", { host: h.host.handle })}</Link>
            <Link className="font-semibold text-ink underline underline-offset-4 hover:text-brand-deep" href={routes.highlights}>{t("all")}</Link>
          </div>
        </div>
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="pop rotate-1 overflow-hidden rounded-[2rem] bg-paper [--pop:9px]">
            <PostImage post={h} sizes="(min-width: 1024px) 520px, 92vw" className="aspect-[4/5]" priority />
          </div>
        </div>
      </div>
    </Container>
  );
}
