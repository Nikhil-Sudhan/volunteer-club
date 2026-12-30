import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ParentDecision } from "@/components/desk";
import { ButtonLink, Container, PostImage, VerifiedBadge } from "@/components/ui";
import { sha } from "@/lib/auth";
import { routes } from "@/lib/constants";
import { getPost, parentRequest } from "@/lib/queries";

export const metadata: Metadata = { title: "Parent approval", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ask = await parentRequest(sha(token));
  const p = ask && (await getPost(ask.slug, null));
  const opp = await getTranslations("opp");
  if (!ask || !p)
    return (
      <Container className="py-16 pb-24">
        <h1 className="text-5xl display text-ink sm:text-7xl">This link has been used</h1>
        <p className="mt-5 mb-8 text-xl text-muted">Either you&apos;ve already answered, or the link has expired. They can tap “I&apos;m in” again to send a new one.</p>
        <ButtonLink href={routes.home}>Go to the home page</ButtonLink>
      </Container>
    );
  return (
    <Container className="pt-10 pb-24">
      <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
        <div>
          <h1 className="text-5xl display text-ink sm:text-7xl">Can {ask.name} go?</h1>
          <p className="mt-5 mb-8 text-xl text-muted">{ask.name} is under 18 and tapped “I&apos;m in” for the event below. They&apos;re only signed up if you say yes.</p>
          <ParentDecision id={token} name={ask.name} />
        </div>
        <div className="rounded-[1.75rem] bg-paper p-4 shadow-[0_18px_40px_-18px_rgb(29_21_55/0.35)] ring-1 ring-line">
          <PostImage post={p} crop="3x2" sizes="(min-width: 1024px) 480px, 92vw" className="aspect-[16/10]" priority />
          <h2 className="mt-4 text-3xl heading text-ink">{p.title}</h2>
          <p className="mt-2 text-muted">{p.summary}</p>
          <dl className="mt-4 divide-y divide-line border-t border-line">
            {[["When", [p.when, p.duration].filter(Boolean).join(", ")], ["Where", p.place], ["Who can join", opp(`age.${p.age}`)]].map(([a, b]) => <div key={a} className="py-2.5"><dt className="text-sm text-muted">{a}</dt><dd className="font-semibold text-ink">{b}</dd></div>)}
            <div className="py-2.5"><dt className="text-sm text-muted">Hosted by</dt><dd className="font-semibold text-ink">{p.host.name} {p.host.verified && <VerifiedBadge kind={p.host.kind} />}</dd></div>
          </dl>
        </div>
      </div>
    </Container>
  );
}
