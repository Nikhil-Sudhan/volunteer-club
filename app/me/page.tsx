import type { Metadata } from "next";
import Link from "@/components/link";
import { TabRow } from "@/components/tab-row";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { addTeammate, closeSession, decideCrew, decideSlot, markSeen, removeTeammate, sayThanks } from "@/actions/club";
import { skillsCertificate } from "@/actions/posts";
import { Act, DeleteAccount, OneField, ProfileForm, SessionForm, SignOut, VerifyForm } from "@/components/desk";
import { Avatar, ButtonLink, Container, EmptyBox, PostCard, VerifiedBadge } from "@/components/ui";
import { getViewer, type Viewer } from "@/lib/auth";
import { causes, routes } from "@/lib/constants";
import { certificatesOf, crewOf, lastVerification, mySlots, offeredBy, ownDetails, postsFor, postsRunBy, slotRequests, teamOf, unseenNotices } from "@/lib/queries";
import { flat, type Search } from "@/lib/validate";

export const metadata: Metadata = { title: "Your club page", robots: { index: false } };
const box = "rounded-3xl bg-mist p-5";
const grid = "mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3";
const chip = (s: string) => <span className="rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">{s}</span>;
const H = ({ children }: { children: ReactNode }) => <h2 className="text-3xl heading text-ink">{children}</h2>;
const Person = ({ handle, name, children }: { handle: string; name: string; children?: ReactNode }) => (
  <li className="flex flex-wrap items-center gap-3 py-3">
    <Avatar name={handle} color={causes.other.color} />
    <Link href={routes.profile(handle)} className="mr-auto min-w-0 leading-tight"><span className="block font-bold text-ink">{name}</span><span className="block text-sm text-muted">@{handle}</span></Link>
    {children}
  </li>
);

export default async function Page({ searchParams }: { searchParams: Search }) {
  const v = await getViewer();
  const s = await flat(searchParams);
  if (!v) redirect(`${routes.signIn}?next=${encodeURIComponent(`/me${s.tab ? `?tab=${encodeURIComponent(s.tab)}` : ""}`)}`);
  const tabs: [string, string][] = [
    ["going", "Going"], ["hosting", "Hosting"], ["crew", "Crew"], ...(v.kind === "pro" ? [["sessions", "Sessions"] as [string, string]] : []),
    ...(v.kind !== "person" ? [["verify", "Verified badge"] as [string, string]] : []), ["profile", "Profile"],
  ];
  const tab = tabs.some(([k]) => k === s.tab) ? s.tab! : "going";
  const news = await unseenNotices(v.id);
  const View = { going: Going, hosting: Hosting, crew: Crew, sessions: Sessions, verify: Verify, profile: Edit }[tab]!;
  return (
    <>
      <div className="bg-mist">
        <Container className="flex flex-col gap-6 pt-10 pb-10 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-5">
            <Avatar name={v.handle} color={causes.skills.color} className="size-20 text-4xl" />
            <div className="min-w-0">
              <h1 className="text-4xl display break-words text-ink sm:text-6xl">{v.name} {v.verified && <VerifiedBadge kind={v.kind} />}</h1>
              <p className="mt-1 text-lg text-muted">@{v.handle}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {v.isAdmin && <ButtonLink href="/admin" look="dark">Team desk</ButtonLink>}
            <ButtonLink href={routes.profile(v.handle)} look="outline">See your profile</ButtonLink>
          </div>
        </Container>
      </div>
      <Container className="pt-8 pb-24 sm:pb-32">
        {news.length > 0 && (
          <section aria-labelledby="news-heading" className="pop mb-9 rounded-3xl bg-brand-soft p-5 [--pop:5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="news-heading" className="text-2xl heading text-ink">New for you</h2>
              <Act run={markSeen} look="quiet">Mark all as read</Act>
            </div>
            <ul className="mt-2 divide-y divide-ink/15">
              {news.map((n) => <li key={n.id} className="py-2.5 text-ink">{n.href ? <Link href={n.href} className="font-semibold underline underline-offset-4">{n.body}</Link> : n.body}</li>)}
            </ul>
          </section>
        )}
        <TabRow current={tab} aria-label="Your club page" className="-mx-5 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
          {tabs.map(([k, label]) => (
            <Link key={k} href={`/me?tab=${k}`} aria-current={k === tab ? "page" : undefined} className={`shrink-0 rounded-full border-2 px-4 py-2 font-semibold whitespace-nowrap transition-colors ${k === tab ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-ink"}`}>{label}</Link>
          ))}
        </TabRow>
        <div className="mt-9"><View v={v} /></div>
      </Container>
    </>
  );
}

async function Going({ v }: { v: Viewer }) {
  const [posts, slots, certs] = await Promise.all([postsFor(v.id), mySlots(v.id), certificatesOf(v.id)]);
  const label = { going: "✓ You're in", parent: "Waiting for a parent", pending: "Request sent", waitlist: "On the waiting list" } as Record<string, string>;
  return (
    <div className="space-y-14">
      <section>
        <H>Where you&apos;re showing up</H>
        {posts.length ? (
          <ul className={grid}>
            {posts.map((p) => <li key={p.slug}><PostCard post={p} note={<li className="rounded-full bg-ink px-2.5 py-1 text-paper">{p.status === "cancelled" ? "Called off" : p.status === "wrapped" ? "Wrapped up" : label[p.mine!]}</li>} /></li>)}
          </ul>
        ) : (
          <EmptyBox>Nothing yet. <Link href={routes.explore} className="font-semibold text-ink underline underline-offset-4">Find something near you</Link> and tap “I&apos;m in”.</EmptyBox>
        )}
      </section>
      {slots.length > 0 && (
        <section>
          <H>Sessions you asked for</H>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2">
            {slots.map((x) => (
              <li key={x.slug} className="rounded-3xl bg-skill-soft p-5">
                <p className="text-xl heading text-ink">{x.title}</p>
                <p className="mt-1 text-muted">{x.when_text}, with <Link href={routes.profile(x.handle)} className="font-semibold text-ink">{x.name}</Link></p>
                <div className="mt-3">
                  {x.status === "requested" && chip("Waiting for a reply")}
                  {x.status === "declined" && chip("Not this time")}
                  {x.status === "confirmed" && <a href={x.link!} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold break-all text-ink underline underline-offset-4">Join the call: {x.link}</a>}
                  {x.status === "done" && (x.thanks ? <p className="text-ink">You said: “{x.thanks}”</p> : <OneField run={sayThanks.bind(null, x.slug)} label="Leave a short thank-you" hint="It appears on their profile, without your name." button="Send" done="Thank you sent." />)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {certs.length > 0 && (
        <section>
          <H>Your certificates</H>
          <ul className={grid}>
            {certs.map((c) => <li key={c.id}><Link href={routes.certificate(c.id)} className="pop pop-lift block h-full rounded-3xl bg-brand-soft p-5 text-ink [--pop:4px]"><span className="block text-xl heading">{c.title}</span><span className="mt-1 block text-sm text-muted">Signed by {c.signed_by}</span></Link></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

async function Hosting({ v }: { v: Viewer }) {
  const posts = await postsRunBy(v.id);
  const note = { cancelled: "Called off", wrapped: "Wrapped up", hidden: "Taken down" } as Record<string, string>;
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3"><H>What you&apos;re hosting</H><ButtonLink href={routes.organiseNew}>Host your own</ButtonLink></div>
      {posts.length ? (
        <ul className={grid}>{posts.map((p) => <li key={p.slug}><PostCard post={p} href={routes.manage(p.slug)} note={note[p.status] && <li className="rounded-full bg-ink px-2.5 py-1 text-paper">{note[p.status]}</li>} /></li>)}</ul>
      ) : <EmptyBox>Nothing yet. Post your first one in about three minutes.</EmptyBox>}
    </section>
  );
}

async function Crew({ v }: { v: Viewer }) {
  const [crew, team] = await Promise.all([crewOf(v.id), v.kind === "org" ? teamOf(v.id) : []]);
  const asks = crew.filter((c) => c.status === "requested"), inside = crew.filter((c) => c.status === "in");
  return (
    <div className="max-w-3xl space-y-12">
      {v.kind === "org" && (
        <section>
          <H>Your team</H>
          <p className="mt-2 text-muted">Up to four people who can help run your posts, approve volunteers and sign certificates.</p>
          <ul className="mt-3 divide-y divide-line">{team.map((x) => <Person key={x.handle} {...x}><Act run={removeTeammate.bind(null, x.handle)} look="quiet" sure="Yes, remove" done="Removed.">Remove</Act></Person>)}</ul>
          {team.length < 4 && <div className="mt-4 max-w-md"><OneField run={addTeammate} label="Add someone by their @handle" placeholder="@handle" button="Add" done="Added to your team." clear /></div>}
        </section>
      )}
      {asks.length > 0 && (
        <section>
          <H>Want to join your crew</H>
          <ul className="mt-3 divide-y divide-line">
            {asks.map((c) => <Person key={c.handle} handle={c.handle} name={c.name}><Act run={decideCrew.bind(null, c.handle, true)}>Add to crew</Act><Act run={decideCrew.bind(null, c.handle, false)} look="quiet">Not now</Act></Person>)}
          </ul>
        </section>
      )}
      <section>
        <H>Your crew</H>
        {inside.length ? <ul className="mt-3 divide-y divide-line">{inside.map((c) => <Person key={c.handle} handle={c.handle} name={c.name}><Act run={decideCrew.bind(null, c.handle, false)} look="quiet" sure="Yes, remove">Remove</Act></Person>)}</ul>
          : <EmptyBox>Nobody yet. Share your profile, or add people you&apos;ve volunteered with.</EmptyBox>}
      </section>
    </div>
  );
}

async function Sessions({ v }: { v: Viewer }) {
  const [offered, asks] = await Promise.all([offeredBy(v.id), slotRequests(v.id)]);
  return (
    <div className="max-w-3xl space-y-12">
      <section>
        <H>Your sessions</H>
        {offered.length ? (
          <ul className="mt-6 space-y-5">
            {offered.map((g) => {
              const mine = asks.filter((a) => a.slug === g.slug);
              const done = mine.filter((a) => a.status === "done").length;
              return (
                <li key={g.slug} className={box}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><p className="text-xl heading text-ink">{g.title}</p><p className="mt-1 text-muted">{g.when_text}, {g.length}. {g.slots} slots.</p></div>
                    {g.status === "open" ? <Act run={closeSession.bind(null, g.slug)} look="outline" sure="Yes, close it" done="Closed. No new requests.">Close</Act> : chip("Closed")}
                  </div>
                  <ul className="mt-3 divide-y divide-line">
                    {mine.map((a) => (
                      <li key={a.handle} className="py-4">
                        <p className="text-ink"><Link href={routes.profile(a.handle)} className="font-bold">{a.name}</Link>: {a.need}</p>
                        <div className="mt-2 space-y-3">
                          {a.status === "requested" && (
                            <>
                              <OneField run={confirmWith.bind(null, g.slug, a.handle)} label="Call link" placeholder="https://meet.google.com/…" button="Confirm" done="Confirmed. They have the link." />
                              <Act run={decideSlot.bind(null, g.slug, a.handle, "declined", "")} look="quiet">I can&apos;t take this one</Act>
                            </>
                          )}
                          {a.status === "confirmed" && <Act run={decideSlot.bind(null, g.slug, a.handle, "done", "")} done="Marked as done. Hours added.">We&apos;ve had the session</Act>}
                          {a.status === "done" && chip("Done")}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {done > 0 && <div className="mt-3"><Act run={skillsCertificate.bind(null, g.slug)} look="dark" done="Your certificate is ready under Going.">Get your certificate</Act></div>}
                </li>
              );
            })}
          </ul>
        ) : <EmptyBox>No sessions yet.</EmptyBox>}
      </section>
      <section>
        <H>Offer a session</H>
        <div className="mt-5">{v.verified ? <SessionForm field={v.field ?? "health"} /> : <p className="text-lg text-muted">You can offer sessions once you&apos;re verified. <Link href="/me?tab=verify" className="font-semibold text-ink underline underline-offset-4">Get verified</Link></p>}</div>
      </section>
    </div>
  );
}
async function confirmWith(slug: string, handle: string, link: string) {
  "use server";
  return decideSlot(slug, handle, "confirmed", link);
}

async function Verify({ v }: { v: Viewer }) {
  const last = await lastVerification(v.id);
  return (
    <section className="max-w-2xl">
      <H>Verified badge</H>
      {v.verified ? <p className="mt-3 text-lg text-ink">✓ You&apos;re verified. Your badge shows next to your name everywhere.</p>
        : last?.status === "waiting" ? <p className="mt-3 text-lg text-ink">We have your document. A person on our team is checking it.</p>
        : (
          <>
            <p className="mt-3 mb-6 text-lg text-muted">{last?.status === "declined" ? "We couldn't verify you with your last document. Please send a clearer one." : "A person on our team checks your document, then the badge appears on your profile and posts."}</p>
            <VerifyForm kind={v.kind} />
          </>
        )}
    </section>
  );
}

async function Edit({ v }: { v: Viewer }) {
  const d = (await ownDetails(v.id))!;
  return (
    <div className="max-w-2xl space-y-12">
      <section><H>Your profile</H><div className="mt-5"><ProfileForm kind={v.kind} start={d} /></div></section>
      <section className="border-t border-line pt-8">
        <H>Your account</H>
        <p className="mt-2 mb-5 text-muted">Signed in as {v.email}</p>
        <SignOut />
        <div className="mt-8"><DeleteAccount hasPassword={d.has_password} handle={v.handle} /></div>
      </section>
    </div>
  );
}
