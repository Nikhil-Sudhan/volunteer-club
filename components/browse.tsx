"use client";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { searchPeople } from "@/actions/posts";
import { causeKeys, isCause, routes } from "@/lib/constants";
import { findPlace, kmBetween, matchesPlace, sortByNearest, type LatLng, type Place } from "@/lib/places";
import type { Highlight, Post, Profile } from "@/lib/types";
import { whereIs } from "./feed";
import { PillTabs, pillSelectClass } from "./fields";
import { locate, useMyPlace } from "./hooks";
import { PlacePicker } from "./place";
import { toast } from "./toaster";
import { buttonClass, ButtonLink, cardClass, Pin, PostCard, PostImage, ProfileChip, SearchIcon } from "./ui";

const tabs = ["all", "ground", "online", "skills"] as const;
type Tab = (typeof tabs)[number];

export function ExploreView({ posts, start, people: firstPeople }: { posts: Post[]; start: { q?: string; tab?: string; cause?: string; place?: string; near?: string }; people: Profile[] }) {
  const t = useTranslations("explore");
  const causeName = useTranslations("causes");
  const [text, setText] = useState(start.q ?? "");
  const [tab, setTab] = useState<Tab>(start.cause === "skills" ? "skills" : (tabs.find((x) => x === start.tab) ?? "all"));
  const [cause, setCause] = useState<string>(isCause(start.cause) && start.cause !== "skills" ? start.cause : "");
  const [place, setPlace] = useState<Place | null>(findPlace(start.place) ?? null);
  const wantsNear = start.near === "1";
  const [gps, setGps] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(wantsNear);
  const [saved] = useMyPlace();
  const from = gps ?? saved;
  const [people, setPeople] = useState({ for: start.q ?? "", list: firstPeople });
  const nearMe = useCallback(() => locate().then(setGps).catch(() => toast(t("nearFail"))).finally(() => setLocating(false)), [t]);
  useEffect(() => {
    if (wantsNear) nearMe();
  }, [wantsNear, nearMe]);

  const needle = text.trim().toLowerCase();
  const handle = needle.startsWith("@") ? needle.slice(1) : null;
  useEffect(() => {
    if (needle === people.for.trim().toLowerCase()) return;
    let stale = false;
    const timer = setTimeout(() => {
      (needle ? searchPeople(needle) : Promise.resolve([])).then((list) => !stale && setPeople({ for: needle, list })).catch(() => {});
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [needle, people.for]);
  const shownPeople = needle
    ? people.list.filter((p) => (handle !== null ? p.handle.startsWith(handle) : p.handle.includes(needle) || p.name.toLowerCase().includes(needle)))
    : [];

  const found = posts
    .filter(
      (p) =>
        (!needle ||
          (handle !== null
            ? p.host.handle.startsWith(handle)
            : [p.title, p.summary, p.place, p.host.handle, p.causeOther ?? causeName(p.cause)].some((s) => s.toLowerCase().includes(needle)))) &&
        (tab === "all" || (tab === "ground" && p.mode !== "online") || (tab === "online" && p.mode === "online") || (tab === "skills" && !!p.skill)) &&
        (!cause || p.cause === cause) &&
        (!place || matchesPlace({ ...p, distanceKm: whereIs(p) ? kmBetween(place, whereIs(p)!) : undefined }, place)),
    )
    .map((post) => ({ post, km: from && whereIs(post) ? kmBetween(from, whereIs(post)!) : undefined }))
    .sort((a, b) => (from && a.km !== b.km ? (a.km ?? Infinity) - (b.km ?? Infinity) : 0));
  const filtered = !!(needle || cause || place || tab !== "all");
  const clear = () => {
    setText("");
    setTab("all");
    setCause("");
    setPlace(null);
  };
  return (
    <div>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative max-w-2xl">
        <label>
          <span className="sr-only">{t("searchLabel")}</span>
          <input
            type="search" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={t("searchPlaceholder")}
            className="w-full rounded-full border-2 border-ink bg-paper py-4 pr-5 pl-13 text-lg text-ink shadow-[0_6px_0_0_var(--color-ink)] transition-shadow placeholder:text-muted focus:shadow-[0_6px_0_0_var(--color-brand)] focus:outline-none"
          />
        </label>
        <SearchIcon size={22} className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-ink" />
      </form>
      <div className="mt-7 space-y-3">
        <PillTabs label={t("tabsLabel")} value={tab} onChange={setTab} options={tabs.map((x) => ({ value: x, label: t(`tabs.${x}`) }))} />
        <div className="flex flex-wrap items-center gap-2">
          <label>
            <span className="sr-only">{t("causeLabel")}</span>
            <select value={cause} onChange={(e) => setCause(e.target.value)} className={pillSelectClass}>
              <option value="">{t("allCauses")}</option>
              {causeKeys.filter((c) => c !== "skills").map((c) => <option key={c} value={c}>{causeName(c)}</option>)}
            </select>
          </label>
          <PlacePicker variant="pill" label={t("placeLabel")} value={place} onChange={setPlace} />
          <button
            type="button" aria-pressed={!!gps} disabled={locating}
            onClick={() => {
              if (gps) return setGps(null);
              setLocating(true);
              nearMe();
            }}
            className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 font-semibold transition-colors active:scale-[0.97] disabled:opacity-70 ${gps ? "border-brand bg-brand text-ink" : "border-line bg-paper text-ink hover:border-ink"}`}
          >
            <Pin />
            {t(locating ? "locating" : gps ? "nearOn" : "nearMe")}
          </button>
          {filtered && <button type="button" onClick={clear} className="px-2 py-2 font-semibold text-brand-deep underline underline-offset-4">{t("clear")}</button>}
        </div>
      </div>
      {shownPeople.length > 0 && (
        <section aria-labelledby="people-heading" className="mt-10">
          <h2 id="people-heading" className="text-2xl heading text-ink">{t("people")}</h2>
          <ul className="-mx-5 mt-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
            {shownPeople.map((p) => <li key={p.handle} className="shrink-0"><ProfileChip profile={p} /></li>)}
          </ul>
        </section>
      )}
      <section aria-labelledby="results-heading" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="results-heading" aria-live="polite" className="text-2xl heading text-ink">{t("results", { count: found.length })}</h2>
        </div>
        {tab === "skills" && (
          <p className="mt-4 rounded-3xl bg-skill-soft px-5 py-4 text-ink">
            <Link href={routes.skills} className="font-bold text-skill underline underline-offset-4">{causeName("skills")}</Link>: {t("skillsHint")}
          </p>
        )}
        {found.length > 0 ? (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {found.map(({ post, km }) => <li key={post.slug}><PostCard post={post} km={km} /></li>)}
          </ul>
        ) : (
          <div className="mt-6 rounded-[1.75rem] border-2 border-dashed border-line p-8 text-center">
            <p className="text-2xl heading text-ink">{t("emptyTitle")}</p>
            <p className="mt-2 text-muted">{t("emptyBody")}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={clear} className={buttonClass("outline")}>{t("clear")}</button>
              <ButtonLink href={routes.organise}>{t("emptyCta")}</ButtonLink>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const number = new Intl.NumberFormat("en-IN");
export function HighlightsView({ highlights, startPlace }: { highlights: Highlight[]; startPlace?: string }) {
  const t = useTranslations("highlights");
  const [saved] = useMyPlace();
  const [place, setPlace] = useState<Place | null>(findPlace(startPlace) ?? null);
  const shown = sortByNearest(place ?? saved, highlights.filter((h) => !place || matchesPlace({ mode: "venue", city: h.city }, place)), (h) => findPlace(h.city));
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-full max-w-sm"><PlacePicker label={t("placeLabel")} value={place} onChange={setPlace} /></div>
      </div>
      {shown.length > 0 ? (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((h) => (
            <li key={h.slug}>
              <article className={`${cardClass} pop group relative flex h-full flex-col transition-transform duration-300 hover:-translate-y-1`}>
                <PostImage post={h} sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 92vw" className="aspect-[16/10]" />
                <div className="flex flex-1 flex-col px-1 pt-3">
                  <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-brand-deep">{t("ago", { hours: h.hoursAgo })}</p></div>
                  <h2 className="mt-1.5 text-2xl heading text-ink"><Link href={routes.highlight(h.slug)} className="after:absolute after:inset-0 after:rounded-[1.75rem]">{h.title}</Link></h2>
                  <p className="mt-1 text-sm text-muted">@{h.host.handle}, {h.city}</p>
                  <dl className="mt-auto grid grid-cols-2 gap-2.5 pt-4">
                    {([[h.showedUp, t("showedUp")], [h.hoursGiven, t("hoursGiven")]] as const).map(([n, label]) => (
                      <div key={label} className="rounded-2xl bg-mist p-3.5">
                        <dd className="text-3xl display text-ink">{number.format(n)}</dd>
                        <dt className="mt-0.5 text-sm text-muted">{label}</dt>
                      </div>
                    ))}
                  </dl>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-[1.75rem] border-2 border-dashed border-line p-8 text-center">
          <p className="text-2xl heading text-ink">{t("emptyTitle")}</p>
          <p className="mt-2 text-muted">{t("emptyBody")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setPlace(null)} className={buttonClass("outline")}>{t("everywhere")}</button>
            <ButtonLink href={`${routes.explore}?near=1`}>{t("emptyCta")}</ButtonLink>
          </div>
        </div>
      )}
    </div>
  );
}
