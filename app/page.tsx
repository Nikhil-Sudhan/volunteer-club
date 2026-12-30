import { useTranslations } from "next-intl";
import Link from "@/components/link";
import type { CSSProperties, ReactNode } from "react";
import { MotionToggle, TypingText } from "@/components/chrome";
import { HighlightsStrip, LiveFeed } from "@/components/feed";
import { LocationControl } from "@/components/place";
import { ButtonLink, Container, FeedImage, Logo, Pin, popButton, SearchIcon } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { causeKeys, causes, routes, skillFields, skillKeys, type Cause } from "@/lib/constants";
import { feedPosts, freshHighlights } from "@/lib/queries";
import type { Highlight, Post } from "@/lib/types";

export default async function Page() {
  const v = await getViewer();
  const [posts, highlights] = await Promise.all([feedPosts(v?.id ?? null), freshHighlights()]);
  return <Home posts={posts} highlights={highlights} />;
}

const css = (s: Record<string, string | number>) => s as CSSProperties;
const photos: [string, string, string][] = [
  ["tree-planting", "Two volunteers in green vests planting a sapling in a park", "Environment"],
  ["blood-donation", "Donors resting on beds at a blood donation camp with a nurse nearby", "Health"],
  ["reading-circle", "A volunteer reading a picture book with a group of children", "Education"],
  ["animal-shelter", "Volunteers treating a puppy at an animal shelter", "AnimalWelfare"],
  ["health-camp", "Volunteers checking the blood pressure of elderly people at a health camp", "ElderlyCare"],
];
const qr = "1101010110111001001111011".split("");
const tile = "pop pop-lift group flex h-full flex-col items-center justify-center gap-2 rounded-3xl px-2 py-4 text-center sm:gap-3 sm:py-6";
const tick = <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-brand text-xs font-bold">✓</span>;

function Home({ posts, highlights }: { posts: Post[]; highlights: Highlight[] }) {
  const t = useTranslations("home");
  const cause = useTranslations("causes");
  const field = useTranslations("skillFields");
  const words = t.raw("rotator.words") as string[];
  const can = t.raw("both.can") as string[];
  return (
    <>
      <section aria-labelledby="hero-heading" className="relative">
        <Container className="grid items-center gap-10 pt-8 pb-10 lg:grid-cols-[1.08fr_1fr] lg:gap-12 lg:pt-8 lg:pb-12">
          <div className="min-w-0">
            <h1 className="text-[clamp(4.25rem,12vw,9.5rem)] display text-ink" id="hero-heading">
              {t("title").split(" ").map((w, i) => <span key={w}><span className="stretchy" style={css({ "--i": i })}>{w}</span> </span>)}
            </h1>
            <p className="mt-6 text-2xl font-bold text-ink sm:text-3xl">
              <span className="sr-only">{t("rotator.lead")} {words.join(", ")}.</span>
              <span aria-hidden="true" className="rotator">
                {t("rotator.lead")}{" "}
                <span className="rotator-window"><span className="rotator-track motion">{[...words, words[0]].map((w, i) => <span key={i}>{w}</span>)}</span></span>
              </span>
            </p>
            <p className="mt-4 max-w-xl text-xl text-muted">{t("lede")}</p>
            <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-5">
              <Link
                className="cta-hero motion inline-flex items-center gap-3 rounded-full border-2 border-ink bg-brand px-7 py-4 text-xl font-bold text-ink hover:bg-brand-hover sm:px-9 sm:py-5 sm:text-2xl"
                href={`${routes.explore}?near=1`}
              >
                <Pin className="pin" width={22} height={27} />{t("ctaFind")}
              </Link>
              <ButtonLink look="outline" href={routes.organise}>{t("ctaOrganise")}</ButtonLink>
            </div>
            <div className="mt-9"><LocationControl /></div>
            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <span>{t("trust")}</span>
              <MotionToggle className="-ml-3 sm:ml-0" />
            </div>
          </div>
          <LiveFeed posts={posts} />
        </Container>
        <Container className="pb-12 sm:pb-16"><HighlightsStrip highlights={highlights} /></Container>
      </section>

      <section aria-labelledby="stories-heading">
        <Container className="pt-6 pb-16 sm:pt-8 sm:pb-24">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 className="text-5xl display text-ink sm:text-7xl" id="stories-heading">{t("stories.heading")}</h2>
            <p className="text-lg text-muted">{t("stories.body")}</p>
          </div>
          <ul className="mt-9 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-5 sm:gap-y-7 lg:grid-cols-6">
            {causeKeys.map((c) => (
              <li key={c}>
                <Link className={`${tile} cause-tile`} href={c === "skills" ? routes.skills : `${routes.explore}?cause=${c}`} style={css({ "--c": causes[c].color })}>
                  <span aria-hidden="true" className="wiggle text-4xl sm:text-5xl">{causes[c].emoji}</span>
                  <span className="text-sm leading-tight font-semibold text-ink sm:text-base">{cause(c)}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link className={`${tile} bg-ink text-paper [--pop-color:var(--color-brand)] hover:bg-ink/90`} href={routes.explore}>
                <Logo className="wiggle size-10 text-brand sm:size-12" />
                <span className="text-sm leading-tight font-semibold sm:text-base">{t("stories.all")}</span>
              </Link>
            </li>
          </ul>
        </Container>
      </section>

      <section aria-labelledby="both-heading" className="bg-mist">
        <Container className="py-16 sm:py-24">
          <h2 className="max-w-4xl text-5xl display text-ink sm:text-7xl" id="both-heading">{t("both.heading")}</h2>
          <p className="mt-5 max-w-2xl text-xl text-muted">{t("both.body")}</p>
          <ul className="mt-11 grid gap-8 md:grid-cols-2 md:gap-7">
            {([["person", "🙋", "bg-brand-field", "joinPerson"], ["org", "🏛️", "bg-skill-soft", "joinOrg"]] as const).map(([k, emoji, bg, label]) => (
              <li key={k} className="pop group flex flex-col rounded-[2rem] bg-paper p-7 [--pop:9px] sm:p-9">
                <span aria-hidden="true" className={`pop grid size-20 -rotate-3 place-items-center rounded-3xl text-5xl [--pop:4px] ${bg}`}><span className="wiggle">{emoji}</span></span>
                <h3 className="mt-7 text-4xl heading text-ink">{t(`both.${k}.title`)}</h3>
                <p className="mt-3 text-lg text-muted">{t(`both.${k}.body`)}</p>
                <ul className="mt-5 mb-8 flex flex-wrap gap-2">{can.map((c) => <li key={c} className="rounded-full border-2 border-ink bg-brand-soft px-3.5 py-1 font-semibold text-ink">✓ {c}</li>)}</ul>
                <Link className={`${popButton} mt-auto self-start`} href={`${routes.join}?as=${k}`}>{t(`both.${label}`)}</Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="photos-heading" className="overflow-hidden pt-16 pb-16 sm:pt-24 sm:pb-20">
        <Container>
          <h2 className="max-w-4xl text-5xl display text-ink sm:text-7xl" id="photos-heading">{t("photos.heading")}</h2>
          <p className="mt-5 max-w-xl text-xl text-muted">{t("photos.body")}</p>
        </Container>
        <div className="pausable marquee-viewport mt-10 overflow-hidden pt-4 pb-6">
          <ul className="marquee-track motion" style={css({ "--dur": "80s", "--gap": "1.5rem" })}>
            {[...photos, ...photos].map(([name, alt, tag], i) => {
              const copy = i >= photos.length;
              return (
                <li key={i} aria-hidden={copy || undefined} className={`pop relative w-[78vw] shrink-0 overflow-hidden rounded-[1.75rem] sm:w-[30rem] ${i % 2 ? "rotate-1" : "-rotate-1"} ${copy ? "loop-copy" : ""}`}>
                  <FeedImage name={name} crop="3x2" alt={copy ? "" : alt} sizes="(min-width: 640px) 480px, 78vw" eager className="aspect-[3/2] w-full object-cover" />
                  <span className="absolute bottom-4 left-4 rounded-full border-2 border-ink bg-paper px-3 py-0.5 text-sm font-semibold text-ink">#{tag}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section aria-labelledby="skills-heading">
        <Container className="pt-6 pb-24 sm:pb-32">
          <div className="pop relative rounded-[2.5rem] bg-skill px-6 pt-12 pb-9 text-paper [--pop:11px] sm:p-12 sm:pt-14">
            <p className="pop floaty motion absolute -top-5 right-5 rotate-2 rounded-full bg-brand px-4 py-2 text-sm font-bold text-ink [--pop:4px] sm:right-12 sm:text-base">{t("skills.rule")}</p>
            <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-center">
              <div>
                <h2 className="text-6xl display sm:text-8xl" id="skills-heading">{t("skills.heading")}</h2>
                <p className="mt-5 max-w-xl text-xl text-paper/90">{t("skills.lede")}</p>
              </div>
              <ul className="grid gap-5">
                {([["get", "🙏"], ["give", "🎓"]] as const).map(([k, emoji]) => (
                  <li key={k}>
                    <Link className="pop pop-lift group flex items-center gap-4 rounded-3xl bg-paper p-5 text-ink hover:bg-skill-soft sm:p-6" href={`${routes.skills}?tab=${k}`}>
                      <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-skill-soft text-4xl"><span className="wiggle">{emoji}</span></span>
                      <span><span className="block text-2xl heading">{t(`skills.${k}.title`)}</span><span className="mt-1 block text-muted">{t(`skills.${k}.body`)}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <ul aria-label={t("skills.fieldsLabel")} className="mt-11 flex flex-wrap gap-x-2.5 gap-y-3.5">
              {skillKeys.filter((k) => k !== "other").map((k) => (
                <li key={k}>
                  <Link className="pop pop-lift inline-block rounded-full bg-skill-soft px-4 py-1.5 font-semibold text-ink [--pop:3px] hover:bg-paper" href={`${routes.skills}?field=${k}`}>
                    <span aria-hidden="true">{skillFields[k]} </span>{field(`${k}.name`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <Proof />
      <How />

      <section aria-labelledby="organise-heading" className="relative overflow-hidden bg-brand-field text-ink">
        <Logo className="pointer-events-none absolute -right-20 -bottom-28 size-[26rem] text-ink/[0.06] sm:size-[34rem]" />
        <Container className="relative grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[1.25fr_1fr]">
          <div>
            <h2 className="text-6xl display sm:text-8xl" id="organise-heading">{t("organise.heading")}</h2>
            <p className="mt-6 max-w-xl text-xl">{t("organise.body")}</p>
            <ul className="mt-8 flex max-w-2xl flex-wrap gap-x-2.5 gap-y-3.5">
              {(t.raw("organise.points") as string[]).map((p, i) => <li key={p} className={`pop rounded-full bg-paper px-4 py-1.5 font-semibold [--pop:3px] ${i % 2 ? "rotate-1" : "-rotate-1"}`}>{p}</li>)}
            </ul>
            <Link className={`${popButton} mt-10 px-8 py-4 text-xl [--pop:6px]`} href={routes.organise}>{t("ctaOrganise")}</Link>
          </div>
          <div aria-hidden="true" className="mx-auto w-full max-w-sm px-3">
            <div className="pop floaty motion rotate-2 rounded-[2rem] bg-paper p-6 [--pop:10px] sm:p-7">
              <p className="text-sm font-bold text-brand-deep">{t("organise.cardKicker")}</p>
              <p className="mt-1 text-3xl heading">{t("organise.cardTitle")}</p>
              <div className="mt-5 grid grid-cols-8 gap-2">
                {Array.from({ length: 24 }, (_, i) => <span key={i} className="crowd-dot motion aspect-square rounded-full border-2 border-ink" style={css({ "--i": i, background: causes[causeKeys[i % causeKeys.length]].color })} />)}
              </div>
              <div className="mt-6 flex items-center justify-between gap-3">
                <span className="text-lg font-bold">{t("organise.crowd", { count: 24 })}</span>
                <span className="rounded-full border-2 border-ink bg-brand px-5 py-1.5 font-bold shadow-[0_3px_0_0_var(--color-ink)]">{t("how.ui.imIn")}</span>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

function Proof() {
  const t = useTranslations("home.proof");
  const stats = useTranslations("profile.stats");
  const cause = useTranslations("causes");
  return (
    <section aria-labelledby="proof-heading" className="overflow-x-clip border-y-2 border-ink bg-mist">
      <Container className="grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="min-w-0">
          <h2 className="text-5xl display text-ink sm:text-7xl" id="proof-heading">{t("heading")}</h2>
          <p className="mt-5 max-w-xl text-xl text-muted">{t("body")}</p>
          <ul className="mt-7 space-y-3 text-lg text-ink">
            {[...(t.raw("points") as string[]), ...(t.raw("soonPoints") as string[])].map((p) => <li key={p} className="flex items-center gap-3">{tick}{p}</li>)}
          </ul>
          <Link className={`${popButton} mt-9`} href={routes.join}>{t("cta")}</Link>
        </div>
        <div aria-label={t("cardLabel")} className="relative mx-auto w-full max-w-md min-w-0 px-3" role="img">
          <div className="pop absolute inset-x-5 inset-y-0 -rotate-3 rounded-[2rem] bg-brand-field" />
          <div className="pop floaty motion relative rotate-2 rounded-[2rem] bg-paper p-6 [--pop:9px] sm:p-7">
            <div className="flex items-center gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-full border-2 border-ink bg-brand text-2xl font-bold text-ink">{t("name")[0]}</span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-2xl heading text-ink">{t("name")}</p>
                <p className="text-muted">@{t("handle")}, {t("city")}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {[["12", stats("events")], ["4", t("causesLabel")], ["31", stats("crew")]].map(([n, label]) => (
                <div key={label} className="rounded-2xl border-2 border-ink bg-brand-soft p-3"><p className="text-3xl display text-ink">{n}</p><p className="mt-0.5 text-sm text-muted">{label}</p></div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["environment", "animals", "education"] as Cause[]).map((c) => <span key={c} className="rounded-full border-2 border-line px-3 py-1 text-sm text-ink">{causes[c].emoji} {cause(c)}</span>)}
            </div>
            <ul className="mt-5 space-y-2.5 border-t-2 border-line pt-4">
              {["Plant 500 saplings in Sector 21 park", "Saturday reading circle for Classes 3 to 5"].map((x) => (
                <li key={x} className="flex items-center gap-3 text-ink"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold">✓</span><span className="truncate font-semibold">{x}</span></li>
              ))}
            </ul>
          </div>
          <span className="pop floaty motion absolute -top-5 left-0 -rotate-6 rounded-full bg-brand px-3.5 py-1.5 text-sm font-bold text-ink [--pop:3px] [animation-delay:-3s]">✓ {t("sticker")}</span>
        </div>
      </Container>
    </section>
  );
}

function How() {
  const t = useTranslations("home.how");
  const step = (n: number, key: "find" | "tap" | "checkIn" | "certificate", demo: ReactNode) => (
    <li className="relative">
      <div className="relative z-10 flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-lg font-bold text-ink">{n}</span></div>
      <div aria-hidden="true" className="mt-6 h-40 rounded-3xl bg-paper p-4 text-ink shadow-[0_7px_0_0_var(--color-brand)]">{demo}</div>
      <h3 className="mt-8 text-3xl heading">{t(`${key}.title`)}</h3>
      <p className="mt-2 text-paper/75">{t(`${key}.body`)}</p>
    </li>
  );
  return (
    <section aria-labelledby="how-heading" className="scroll-mt-20 bg-ink text-paper" id="how-it-works">
      <Container className="py-20 sm:py-28">
        <h2 className="max-w-4xl text-6xl display sm:text-8xl" id="how-heading">{t("heading")}</h2>
        <div className="relative mt-14">
          <div className="absolute top-5 right-0 left-0 hidden h-1 overflow-hidden rounded-full bg-paper/15 lg:block"><div className="progress-line h-full rounded-full bg-brand" /></div>
          <ol className="grid gap-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {step(1, "find",
              <div className="space-y-2">
                <div className="flex items-center gap-2 rounded-full border-2 border-ink bg-paper px-3 py-1.5 text-sm font-semibold"><SearchIcon size={15} className="shrink-0" /><TypingText phrases={t.raw("find.phrases") as string[]} /></div>
                {(["result1", "result2"] as const).map((r) => <div key={r} className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2 text-sm"><span className="size-2 shrink-0 rounded-full bg-brand" /><span className="truncate">{t(`ui.${r}`)}</span></div>)}
              </div>)}
            {step(2, "tap",
              <div className="flex h-full flex-col items-center justify-center gap-3.5">
                <span className="relative">
                  <span className="demo-button motion grid rounded-full border-2 border-ink bg-brand px-7 py-2.5 text-center font-bold">
                    <span className="demo-before motion col-start-1 row-start-1">{t("ui.imIn")}</span>
                    <span className="demo-after motion col-start-1 row-start-1">✓ {t("ui.youreIn")}</span>
                  </span>
                  <svg className="demo-cursor motion absolute top-1/2 left-1/2" height="26" viewBox="0 0 24 24" width="26"><path className="fill-ink stroke-paper" d="M5 3l14 8.5-6.2 1.5L16 20l-3 1.4-3.2-7L5 18V3Z" strokeLinejoin="round" strokeWidth="1.5" /></svg>
                </span>
                <span className="flex -space-x-2">
                  {(["environment", "education", "health", "elderly"] as Cause[]).map((c) => <span key={c} className="size-7 rounded-full border-2 border-ink" style={{ background: causes[c].color }} />)}
                  <span className="demo-pop motion grid size-7 place-items-center rounded-full border-2 border-ink bg-brand text-xs font-bold">{t("ui.plusOne")}</span>
                </span>
              </div>)}
            {step(3, "checkIn",
              <div className="relative flex h-full items-center justify-center">
                <span className="radar motion absolute size-16 rounded-full border-2 border-brand" />
                <span className="radar motion absolute size-16 rounded-full border-2 border-brand [animation-delay:1.1s]" />
                <svg className="demo-drop motion relative -mt-5" fill="none" height="45" viewBox="0 0 24 30" width="36"><path className="fill-brand stroke-ink" d="M12 29s10-9.3 10-17A10 10 0 0 0 2 12c0 7.7 10 17 10 17Z" strokeWidth="1.5" /><circle className="fill-ink" cx="12" cy="12" r="4" /></svg>
                <span className="demo-pop motion absolute inset-x-0 bottom-0 mx-auto w-fit rounded-full border-2 border-ink bg-brand px-3 py-1 text-sm font-bold whitespace-nowrap">✓ {t("ui.here")}</span>
              </div>)}
            {step(4, "certificate",
              <div className="relative h-full">
                <div className="shine motion absolute top-0 left-0 flex w-[82%] -rotate-2 items-center gap-2.5 rounded-xl border-2 border-ink bg-brand-soft p-2.5">
                  <div className="min-w-0 flex-1">
                    <Logo className="size-5 text-brand" />
                    <p className="mt-1 text-[0.7rem] leading-tight font-bold">{t("ui.certTitle")}</p>
                    <div className="mt-1.5 h-1 w-4/5 rounded bg-ink/15" />
                    <p className="mt-1.5 text-xs font-bold text-brand-deep">{t("ui.certHours")}</p>
                  </div>
                  <div className="grid size-11 shrink-0 grid-cols-5 gap-0.5">{qr.map((x, i) => <span key={i} className={x === "1" ? "bg-ink" : ""} />)}</div>
                </div>
                <div className="demo-pop motion absolute right-0 bottom-0 w-[70%] origin-bottom-right rotate-2 rounded-xl rounded-br-none border-2 border-ink bg-paper px-2.5 py-1.5 shadow-[0_3px_0_0_var(--color-ink)]">
                  <p className="text-[0.7rem] leading-tight font-semibold">{t("ui.thanks")}</p>
                  <p className="mt-0.5 text-[0.65rem] leading-tight text-muted">{t("ui.note")}</p>
                </div>
              </div>)}
          </ol>
        </div>
      </Container>
    </section>
  );
}
