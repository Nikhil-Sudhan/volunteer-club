"use client";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { causes, routes } from "@/lib/constants";
import { Avatar, ButtonLink, Container, Logo, SearchIcon } from "./ui";

const links = [
  { href: routes.explore, key: "explore" },
  { href: routes.skills, key: "skills" },
  { href: routes.organise, key: "organise" },
];

export function SiteHeader({ me }: { me: { handle: string; unseen: number } | null }) {
  const t = useTranslations("nav");
  const brand = useTranslations("brand");
  const path = usePathname();
  const router = useRouter();
  // The menu belongs to the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const close = () => setOpenOn(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  const active = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);
  const search = (className: string) => (
    <form
      role="search" className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        const text = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        e.currentTarget.reset();
        close();
        router.push(text ? `${routes.explore}?q=${encodeURIComponent(text)}` : routes.explore);
      }}
    >
      <label>
        <span className="sr-only">{t("search")}</span>
        <input
          name="q" type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={t("searchPlaceholder")}
          className="w-full rounded-full border-2 border-transparent bg-mist py-2 pr-4 pl-10 text-[0.95rem] text-ink transition-colors placeholder:text-muted focus:border-ink focus:bg-paper focus:outline-none"
        />
      </label>
      <SearchIcon size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
    </form>
  );
  const mine = (className: string) =>
    me && (
      <ButtonLink href={routes.me} look="quiet" className={className} aria-label={`${t("me")}${me.unseen ? `, ${me.unseen} new` : ""}`}>
        <span className="relative">
          <Avatar name={me.handle} color={causes.skills.color} className="size-7 text-sm" />
          {me.unseen > 0 && <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-paper bg-brand" />}
        </span>
        <span className="max-w-32 truncate py-1 -my-1">@{me.handle}</span>
      </ButtonLink>
    );
  return (
    <header className="site-header sticky top-0 z-40 backdrop-blur-md">
      <Container className="flex items-center justify-between gap-2 py-3 sm:gap-4">
        <Link href={routes.home} aria-label={brand("home")} className="group flex min-w-0 items-center gap-2 sm:shrink-0 sm:gap-2.5">
          <Logo className="size-9 shrink-0 text-brand max-[359px]:size-7 sm:size-10 transition-transform duration-500 group-hover:-rotate-6" />
          <span className="flex flex-col">
            <span className="text-lg heading leading-none whitespace-nowrap text-ink max-[359px]:text-[0.9rem] sm:text-[1.4rem]">{brand("name")}</span>
            <span className="mt-0.5 text-[0.7rem] tracking-wide whitespace-nowrap text-muted max-[359px]:text-[0.6rem]">{brand("by")}</span>
          </span>
        </Link>
        <nav aria-label={t("label")} className="hidden lg:block">
          <ul className="flex items-center gap-1 rounded-full bg-mist/80 p-1">
            {links.map((l) => (
              <li key={l.key}>
                <Link
                  href={l.href} aria-current={active(l.href)}
                  className="block rounded-full px-4 py-2 text-[0.95rem] whitespace-nowrap text-muted transition-colors hover:bg-paper hover:text-ink aria-[current=page]:bg-paper aria-[current=page]:font-semibold aria-[current=page]:text-ink aria-[current=page]:shadow-sm"
                >
                  {t(l.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {search("hidden min-w-0 flex-1 max-w-56 xl:block")}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
          {me ? (
            <>
              {mine("px-3 py-2 whitespace-nowrap")}
              <ButtonLink href={routes.organiseNew} className="px-5 py-2.5 whitespace-nowrap">{t("host")}</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href={routes.signIn} look="quiet" className="px-4 py-2.5 whitespace-nowrap">{t("signIn")}</ButtonLink>
              <ButtonLink href={routes.join} className="px-5 py-2.5 whitespace-nowrap">{t("join")}</ButtonLink>
            </>
          )}
        </div>
        {!me && <ButtonLink href={routes.signIn} look="outline" className="ml-auto shrink-0 px-3 py-2 text-sm max-[359px]:px-2.5 whitespace-nowrap sm:px-5 sm:text-base lg:hidden">{t("signIn")}</ButtonLink>}
        <button type="button" className="-mr-2 shrink-0 rounded-full p-2 text-ink hover:bg-mist lg:hidden" aria-expanded={open} aria-controls={menuId} onClick={() => setOpenOn(open ? null : path)}>
          <span className="sr-only">{t(open ? "closeMenu" : "openMenu")}</span>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 8h16M4 16h16"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </Container>
      <div id={menuId} hidden={!open} className="border-t border-line bg-paper lg:hidden">
        <Container className="py-4">
          {search("mb-2")}
          <nav aria-label={t("label")}>
            <ul className="flex flex-col">
              {[...links, { href: routes.howItWorks, key: "howItWorks" }].map((l) => (
                <li key={l.key}>
                  <Link href={l.href} aria-current={active(l.href)} onClick={close} className="block py-3 text-3xl heading text-ink aria-[current=page]:text-brand-deep">{t(l.key)}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-3 flex gap-2 border-t border-line pt-4 pb-2">
            {me ? (
              <>
                {mine("flex-1")}
                <ButtonLink href={routes.organiseNew} className="flex-1">{t("host")}</ButtonLink>
              </>
            ) : (
              <>
                <ButtonLink href={routes.signIn} look="outline" className="flex-1">{t("signIn")}</ButtonLink>
                <ButtonLink href={routes.join} className="flex-1">{t("join")}</ButtonLink>
              </>
            )}
          </div>
        </Container>
      </div>
    </header>
  );
}

const arrow = "M19 12H5m6-6-6 6 6 6";
export function BackButton() {
  const t = useTranslations("nav");
  const path = usePathname();
  const router = useRouter();
  const depth = useRef(0);
  const last = useRef(path);
  const goingBack = useRef(false);
  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    depth.current = Math.max(0, depth.current + (goingBack.current ? -1 : 1));
    goingBack.current = false;
  }, [path]);
  if (path === routes.home || path === routes.organiseNew) return null;
  const parent = path.startsWith("/events/") ? routes.explore : path.startsWith("/highlights/") ? routes.highlights : routes.home;
  return (
    <Container className="pt-3 pb-1 no-print">
      <button
        type="button"
        onClick={() => {
          if (depth.current > 0) {
            goingBack.current = true;
            router.back();
          } else router.push(parent);
        }}
        className="pop pop-lift group inline-flex items-center gap-2 rounded-full bg-paper py-2 pr-5 pl-3 font-bold text-ink [--pop:4px]"
      >
        <span className="grid size-7 place-items-center rounded-full bg-brand transition-transform duration-200 group-hover:-translate-x-0.5">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d={arrow} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        {t("back")}
      </button>
    </Container>
  );
}

export function ScrollTop() {
  const t = useTranslations("nav");
  return (
    <button
      type="button" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className="pop pop-lift group inline-flex items-center gap-2 rounded-full bg-ink py-1.5 pr-4 pl-2 font-semibold text-paper [--pop-border:var(--color-brand)] [--pop-color:var(--color-brand)] [--pop:3px]"
    >
      <span className="grid size-7 place-items-center rounded-full bg-brand text-ink transition-transform duration-200 group-hover:-translate-y-0.5">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M12 19V5m-6 6 6-6 6 6" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {t("top")}
    </button>
  );
}

const MOTION = "tvc:motion";
export function MotionToggle({ className = "" }: { className?: string }) {
  const t = useTranslations("home.motion");
  const paused = useSyncExternalStore(
    (l) => {
      window.addEventListener(MOTION, l);
      return () => window.removeEventListener(MOTION, l);
    },
    () => document.documentElement.dataset.motion === "paused",
    () => false,
  );
  return (
    <button
      type="button" aria-pressed={paused}
      onClick={() => {
        if (paused) delete document.documentElement.dataset.motion;
        else document.documentElement.dataset.motion = "paused";
        try {
          localStorage.setItem("tvc-motion", paused ? "on" : "paused");
        } catch {}
        window.dispatchEvent(new Event(MOTION));
      }}
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-mist hover:text-ink ${className}`}
    >
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d={paused ? "M7 4v16l13-8z" : "M6 4h4v16H6zM14 4h4v16h-4z"} />
      </svg>
      {t(paused ? "play" : "pause")}
    </button>
  );
}

export function TypingText({ phrases }: { phrases: string[] }) {
  const [text, setText] = useState(phrases[0] ?? "");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let which = 0, length = phrases[0]?.length ?? 0, erasing = true, timer: ReturnType<typeof setTimeout>;
    const step = () => {
      let wait = erasing ? 35 : 75;
      if (document.documentElement.dataset.motion === "paused") wait = 500;
      else if (erasing) {
        length -= 1;
        if (length <= 0) [erasing, which, wait] = [false, (which + 1) % phrases.length, 350];
      } else {
        length += 1;
        if (length >= phrases[which].length) [erasing, wait] = [true, 1800];
      }
      setText(phrases[which].slice(0, Math.max(0, length)));
      timer = setTimeout(step, wait);
    };
    timer = setTimeout(step, 1800);
    return () => clearTimeout(timer);
  }, [phrases]);
  return (
    <span className="flex min-w-0 items-center">
      <span className="truncate">{text}</span>
      <span className="caret motion ml-0.5 h-4 w-0.5 shrink-0 bg-ink" aria-hidden="true" />
    </span>
  );
}
