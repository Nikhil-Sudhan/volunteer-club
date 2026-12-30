import Link from "@/components/link";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { causes, routes, type Cause } from "@/lib/constants";
import type { Post, Profile, ProfileKind } from "@/lib/types";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-base font-semibold leading-none transition-[transform,background-color,color,box-shadow] duration-200 hover:shadow-[0_4px_14px_-4px_rgb(29_21_55/0.45)] active:scale-[0.97]";
const buttonLooks = {
  primary: "bg-brand text-ink hover:bg-brand-hover",
  dark: "bg-ink text-paper hover:bg-ink/90",
  outline: "border-2 border-ink text-ink hover:bg-ink hover:text-paper",
  quiet: "text-ink hover:bg-mist",
};
export type ButtonLook = keyof typeof buttonLooks;
export const buttonClass = (look: ButtonLook = "primary", className = "") => `${buttonBase} ${buttonLooks[look]} ${className}`;
export function ButtonLink({ look = "primary", className = "", ...props }: ComponentProps<typeof Link> & { look?: ButtonLook }) {
  return <Link {...props} className={buttonClass(look, className as string)} />;
}
export const popButton =
  "pop pop-lift inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-base leading-none font-bold text-ink hover:bg-brand-hover [--pop:5px]";
export const cardClass = "rounded-[1.75rem] bg-paper p-3 shadow-[0_18px_40px_-18px_rgb(29_21_55/0.35)] ring-1 ring-line";

export function Logo({ id = "tvc-ring-clip", ...props }: ComponentProps<"svg">) {
  return (
    <svg viewBox="180 104 893 964" xmlns="http://www.w3.org/2000/svg" fill="currentColor" aria-hidden="true" {...props}>
      <defs>
        <clipPath id={id}>
          <rect x="180" y="104" width="893" height="328" />
        </clipPath>
      </defs>
      <path
        clipPath={`url(#${id})`}
        fillRule="evenodd"
        d="M446.0 296.0a180.5 180.5 0 1 0 361.0 0a180.5 180.5 0 1 0 -361.0 0ZM527.5 296.0a99.0 99.0 0 1 0 198.0 0a99.0 99.0 0 1 0 -198.0 0Z"
      />
      <path
        fillRule="evenodd"
        d="M210.0 391.0L1043.0 391.0Q1061.0 391.0 1061.0 409.0L1061.0 418.0Q1061.0 432.0 1054.0 444.1L713.0 1035.2Q701.0 1056.0 677.0 1056.0L576.0 1056.0Q552.0 1056.0 540.0 1035.2L199.0 444.1Q192.0 432.0 192.0 418.0L192.0 409.0Q192.0 391.0 210.0 391.0ZM368.0 464.0L569.0 464.0Q572.0 464.0 572.0 467.0L572.0 802.0Q572.0 805.0 570.4 802.4L366.6 466.6Q365.0 464.0 368.0 464.0ZM684.0 464.0L885.0 464.0Q888.0 464.0 886.4 466.6L682.6 802.4Q681.0 805.0 681.0 802.0L681.0 467.0Q681.0 464.0 684.0 464.0Z"
      />
    </svg>
  );
}

export function Pin({ className, width = 14, height = 17 }: { className?: string; width?: number; height?: number }) {
  return (
    <svg aria-hidden="true" className={className} width={width} height={height} viewBox="0 0 24 30" fill="currentColor">
      <path d="M12 29s10-9.3 10-17A10 10 0 0 0 2 12c0 7.7 10 17 10 17Zm0-13a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z" />
    </svg>
  );
}
export function SearchIcon({ className, size }: { className?: string; size: number }) {
  return (
    <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2.5" />
      <path d="m20 20-4-4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function FeedImage({ name, crop, alt, sizes, className = "", priority = false, eager = false }: {
  name: string; crop: "4x5" | "3x2"; alt: string; sizes: string; className?: string; priority?: boolean; eager?: boolean;
}) {
  const [small, large] = crop === "4x5" ? [400, 720] : [560, 1120];
  const [width, height] = crop === "4x5" ? [400, 500] : [560, 373];
  const base = `/images/feed/${name}-${crop}`;
  return (
    <img
      src={`${base}-${small}.webp`} srcSet={`${base}-${small}.webp ${small}w, ${base}-${large}.webp ${large}w`} sizes={sizes} width={width} height={height} alt={alt}
      loading={priority || eager ? "eager" : "lazy"} fetchPriority={priority ? "high" : eager ? "low" : "auto"} decoding="async" className={className}
    />
  );
}

export function Avatar({ name, color, className = "size-9 text-sm" }: { name: string; color: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-bold text-paper ${className}`} style={{ background: color }}>
      {name.replace(/^@/, "")[0]?.toUpperCase()}
    </span>
  );
}
export function VerifiedBadge({ kind }: { kind: ProfileKind }) {
  const t = useTranslations("opp");
  const label = t(kind === "pro" ? "verifiedPro" : "verifiedOrg");
  return (
    <span role="img" aria-label={label} title={label} className="inline-grid size-[1.1em] shrink-0 place-items-center rounded-full bg-brand align-[-0.15em] text-[0.65em] font-bold text-ink">
      ✓
    </span>
  );
}

/** Marks the made-up samples, so nobody takes them for real people or events. */
export function DemoTag({ className = "" }: { className?: string }) {
  const t = useTranslations("demo");
  return <span title={t("title")} className={`inline-block shrink-0 rounded-full bg-ink px-2.5 py-1 text-xs leading-4 font-bold text-paper ${className}`}>{t("tag")}</span>;
}
export function DemoNote({ kind, className = "" }: { kind: "event" | "profile" | "highlight"; className?: string }) {
  const t = useTranslations("demo");
  return (
    <p role="note" className={`flex items-center gap-3 rounded-2xl border-2 border-dashed border-ink bg-brand-soft px-4 py-3 font-semibold text-ink ${className}`}>
      <DemoTag />{t(kind)}
    </p>
  );
}

type Pictured = { demo?: boolean;  cause: Cause; causeOther?: string; image?: string; imageAlt?: string; photo?: string };
export function PostImage({ post, crop = "4x5", sizes, className, priority = false }: { post: Pictured; crop?: "4x5" | "3x2"; sizes: string; className: string; priority?: boolean }) {
  const t = useTranslations("causes");
  const { emoji, color } = causes[post.cause];
  return (
    <div className="relative overflow-hidden rounded-2xl">
      {post.image ? (
        <FeedImage name={post.image} crop={crop} alt={post.imageAlt ?? ""} sizes={sizes} priority={priority} className={`w-full object-cover ${className}`} />
      ) : post.photo ? (
        <img src={post.photo} alt={post.imageAlt ?? ""} loading={priority ? "eager" : "lazy"} decoding="async" className={`w-full object-cover ${className}`} />
      ) : (
        <div
          aria-hidden="true" className={`grid w-full place-items-center text-7xl ${className}`}
          style={{ background: `radial-gradient(circle at 30% 25%, color-mix(in srgb, ${color} 55%, white), ${color})` }}
        >
          <span className="drop-shadow-lg">{emoji}</span>
        </div>
      )}
      <span className="absolute top-3 left-3">
        <span className="rounded-full bg-paper/90 px-2.5 py-1 text-xs font-semibold text-ink backdrop-blur">
          <span aria-hidden="true">{emoji} </span>
          {post.causeOther || t(post.cause)}
        </span>
      </span>
      {post.demo && <DemoTag className="absolute top-3 right-3" />}
    </div>
  );
}

export function Progress({ going, needed }: { going: number; needed: number }) {
  const t = useTranslations("opp");
  const percent = Math.min(100, Math.round((going / needed) * 100));
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-mist">
        <div className="bar-fill h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.max(percent, going > 0 ? 3 : 0)}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">{t("going", { going })}</span>
        <span className="text-muted">{t("spotsLeft", { left: Math.max(0, needed - going) })}</span>
      </div>
    </div>
  );
}

export function HostLine({ post }: { post: Pick<Post, "host" | "cause" | "place"> }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <Avatar name={post.host.handle} color={causes[post.cause].color} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-semibold text-ink">
          @{post.host.handle} {post.host.verified && <VerifiedBadge kind={post.host.kind} />}
        </p>
        <p className="truncate text-xs text-muted">{post.place}</p>
      </div>
    </div>
  );
}

export function PostCard({ post, km, href = routes.event(post.slug), note }: { post: Post; km?: number; href?: string | null; note?: ReactNode }) {
  const t = useTranslations("opp");
  const fields = useTranslations("skillFields");
  return (
    <article className={`${cardClass} group relative flex h-full flex-col transition-transform duration-300 ${href ? "hover:-translate-y-1" : ""}`}>
      <header className="flex items-center gap-2 px-1 pb-3">
        <HostLine post={post} />
      </header>
      <PostImage post={post} sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 92vw" className="aspect-[16/10]" />
      <div className="flex flex-1 flex-col px-1 pt-3">
        <h3 className="text-xl heading text-ink">
          {href ? <Link href={href} className="after:absolute after:inset-0 after:rounded-[1.75rem]">{post.title}</Link> : post.title}
        </h3>
        <p className="mt-1 text-sm text-muted">{post.when}</p>
        <ul className="mt-2.5 mb-3 flex flex-wrap gap-1.5 text-xs font-semibold text-ink">
          <li className="rounded-full bg-mist px-2.5 py-1">{t(`mode.${post.mode}`)}</li>
          {post.skill && (
            <li className="rounded-full bg-skill-soft px-2.5 py-1 text-skill">{t("needs", { field: post.skillOther || fields(`${post.skill}.name`) })}</li>
          )}
          {km !== undefined && <li className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-deep">{t("kmAway", { km: km < 10 ? km.toFixed(1) : Math.round(km) })}</li>}
          {note}
        </ul>
        <div className="mt-auto">
          <Progress going={post.going} needed={post.needed} />
        </div>
      </div>
    </article>
  );
}

export function ProfileChip({ profile }: { profile: Profile }) {
  const t = useTranslations("profile");
  return (
    <Link href={routes.profile(profile.handle)} className="flex min-w-56 items-center gap-3 rounded-3xl bg-paper p-3 pr-5 ring-1 ring-line transition-transform duration-200 hover:-translate-y-0.5">
      <Avatar name={profile.handle} color={causes[profile.causes[0] ?? "other"].color} className="size-11 text-base" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-bold text-ink">
          {profile.name} {profile.verified && <VerifiedBadge kind={profile.kind} />}
        </span>
        <span className="block truncate text-sm text-muted">
          @{profile.handle}, {profile.profession ?? t(`kind.${profile.kind}`)}
        </span>
      </span>
      {profile.demo && <DemoTag className="ml-auto" />}
    </Link>
  );
}

/** The orange panel beside the join and sign-in forms. */
export function ClubAside() {
  const t = useTranslations();
  return (
    <aside className="relative hidden overflow-hidden rounded-[2.5rem] bg-brand-field p-10 text-ink lg:sticky lg:top-24 lg:block lg:self-start">
      <Logo id="ring-aside" className="pointer-events-none absolute -right-14 -bottom-20 size-96 text-ink/10" />
      <p className="relative text-7xl display">{t("brand.tagline")}</p>
      <p className="relative mt-6 max-w-sm text-xl">{t("home.both.body")}</p>
      <ul className="relative mt-6 flex flex-wrap gap-2.5">
        {(t.raw("home.both.can") as string[]).map((c) => (
          <li key={c} className="rounded-full border-2 border-ink px-4 py-2 font-semibold">{c}</li>
        ))}
      </ul>
      <p className="relative mt-10 text-sm font-semibold">{t("footer.initiative")}</p>
    </aside>
  );
}
export function EmptyBox({ children }: { children: ReactNode }) {
  return <p className="mt-6 rounded-[1.75rem] border-2 border-dashed border-line p-8 text-center text-lg text-muted">{children}</p>;
}
