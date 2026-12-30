"use client";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toggleJoin } from "@/actions/posts";
import { causes, routes } from "@/lib/constants";
import { findPlace, sortByNearest, type LatLng } from "@/lib/places";
import type { Highlight, JoinStatus, Post } from "@/lib/types";
import { useMyPlace, useProblem } from "./hooks";
import { toast } from "./toaster";
import { cardClass, DemoTag, HostLine, PostImage, Progress } from "./ui";

export const whereIs = (p: Post): LatLng | undefined => (p.lat !== undefined && p.lng !== undefined ? { lat: p.lat, lng: p.lng } : undefined);

/** Keeps the "I'm in" state for a set of posts, updating at once and settling on what the server says. */
export function useJoin(posts: Pick<Post, "slug" | "mine" | "going">[]) {
  const problem = useProblem();
  const [now, setNow] = useState<Record<string, JoinStatus | null>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const status = (p: Pick<Post, "slug" | "mine">) => (p.slug in now ? now[p.slug] : (p.mine ?? null));
  const going = (p: Pick<Post, "slug" | "mine" | "going">) => p.going + (status(p) === "going" ? 1 : 0) - (p.mine === "going" ? 1 : 0);
  const toggle = async (slug: string) => {
    if (busy) return;
    const p = posts.find((x) => x.slug === slug)!;
    setBusy(slug);
    const r = await toggleJoin(slug).catch(() => ({ ok: false as const, error: "That didn't go through. Check your connection and try again." }));
    setBusy(null);
    if (!r.ok) return problem(r, routes.event(p.slug));
    setNow((n) => ({ ...n, [slug]: r.status }));
    setLink(r.shownLink ?? null);
    toast(r.note);
  };
  return { status, going, toggle, busy, link };
}

export function JoinButton({ status, onClick, className = "", size = "sm", busy }: { status: JoinStatus | null; onClick: () => void; className?: string; size?: "sm" | "lg"; busy?: boolean }) {
  const t = useTranslations("opp");
  const joined = status !== null;
  return (
    <button
      type="button" aria-pressed={joined} aria-busy={busy} disabled={status === "declined"} onClick={onClick}
      className={`relative rounded-full font-bold transition-colors duration-200 active:scale-[0.97] ${size === "lg" ? "px-8 py-4 text-lg" : "px-4 py-2.5 text-sm"} ${joined ? "pop bg-ink text-paper" : "bg-brand text-ink hover:bg-brand-hover"} ${busy ? "opacity-70" : ""} ${className}`}
    >
      {status === null ? t("imIn") : status === "going" ? `✓ ${t("youreIn")}` : t(`status.${status}`)}
      {status === "going" && <span aria-hidden="true" className="plus-one pointer-events-none absolute -top-1 right-5 font-bold text-brand-deep">+1</span>}
    </button>
  );
}

export function LiveFeed({ posts }: { posts: Post[] }) {
  const t = useTranslations("home.feed");
  const [place] = useMyPlace();
  const join = useJoin(posts);
  const items = sortByNearest(place, posts, whereIs);
  const columns = [
    { items: items.filter((_, i) => i % 2 === 0), dur: "46s", dir: "up" },
    { items: items.filter((_, i) => i % 2 === 1), dur: "38s", dir: "down" },
  ];
  const card = (p: Post, priority = false) => <FeedCard post={p} status={join.status(p)} going={join.going(p)} busy={join.busy === p.slug} onToggle={() => join.toggle(p.slug)} priority={priority} />;
  return (
    <div role="region" aria-label={t("label")} className="relative min-w-0">
      <ul className="-mx-5 flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto px-5 pt-1 pb-4 lg:hidden">
        {items.map((p, i) => <li key={p.slug} className="w-[82%] max-w-80 shrink-0 snap-center">{card(p, i === 0)}</li>)}
      </ul>
      <div className="pausable feed-viewport -mx-4 hidden h-[min(44rem,calc(100svh-8rem))] grid-cols-2 gap-4 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_9%,black_91%,transparent)] px-4 lg:grid">
        {columns.map((c) => (
          <div key={c.dir} className="feed-track motion" data-dir={c.dir} style={{ "--dur": c.dur } as React.CSSProperties}>
            {c.items.map((p, i) => <div key={p.slug} className="contents">{card(p, i === 0)}</div>)}
            {c.items.map((p) => <div key={`${p.slug}-copy`} className="loop-copy" aria-hidden="true" inert>{card(p)}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function FeedCard({ post, status, going, onToggle, priority, busy }: { post: Post; status: JoinStatus | null; going: number; onToggle: () => void; priority: boolean; busy: boolean }) {
  const t = useTranslations("opp");
  return (
    <article className={cardClass}>
      <header className="flex items-center gap-2 px-1 pb-3"><HostLine post={post} /></header>
      <PostImage post={post} sizes="(min-width: 1024px) 300px, 80vw" className="aspect-[5/4]" priority={priority} />
      <div className="px-1 pt-3">
        <h3 className="text-xl heading text-ink"><Link href={routes.event(post.slug)} className="underline-offset-4 hover:underline">{post.title}</Link></h3>
        <p className="mt-0.5 mb-3 text-sm text-muted">{post.when}</p>
        <Progress going={going} needed={post.needed} />
        <div className="mt-3 flex items-center gap-2">
          <JoinButton status={status} busy={busy} onClick={onToggle} className="flex-1" />
          <Link href={`${routes.event(post.slug)}#comments`} aria-label={t("comments", { count: post.comments })} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted transition-colors hover:bg-mist hover:text-ink">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 5h16v11H9l-5 4V5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
            <span aria-hidden="true">{post.comments}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function HighlightsStrip({ highlights }: { highlights: Highlight[] }) {
  const t = useTranslations("home.ticker");
  const [place] = useMyPlace();
  if (!highlights.length) return null;
  const items = sortByNearest(place, highlights, (h) => findPlace(h.city));
  const row = (copy: boolean) =>
    items.map((h) => (
      <li key={`${copy ? "copy" : "item"}-${h.slug}`} className={copy ? "loop-copy" : ""} aria-hidden={copy || undefined} inert={copy}>
        <Link href={routes.highlight(h.slug)} className="chip-3d flex items-center gap-2.5 rounded-full border-2 border-ink bg-paper px-4 py-1.5 whitespace-nowrap text-ink">
          <span aria-hidden="true">{causes[h.cause].emoji}</span>
          {h.demo && <DemoTag />}
          {t("item", { host: h.host.handle, line: h.line, city: h.city })}
        </Link>
      </li>
    ));
  return (
    <section aria-label={t("aria")} className="pausable pop flex items-stretch overflow-hidden rounded-full bg-brand-field font-semibold text-ink [--pop:7px]">
      <Link href={routes.highlights} className="z-10 flex shrink-0 items-center gap-2.5 rounded-full bg-ink py-3 pr-5 pl-5 text-paper transition-colors hover:text-brand sm:pr-7 sm:pl-6">
        <span className="live-dot size-2.5 rounded-full bg-brand" aria-hidden="true" />
        <span className="text-lg font-bold">{t("label")}</span>
      </Link>
      <div className="marquee-viewport min-w-0 flex-1 overflow-hidden">
        <ul className="marquee-track motion h-full items-center py-2.5 pl-4" style={{ "--dur": "60s", "--gap": "1rem" } as React.CSSProperties}>
          {row(false)}
          {row(true)}
        </ul>
      </div>
    </section>
  );
}
