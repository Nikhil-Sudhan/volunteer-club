import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound, redirect } from "next/navigation";
import { cancelPost, decideSignup, setHours, setOnlineLink, signCertificates } from "@/actions/posts";
import { Act, OneField, PinVenue, WrapUp } from "@/components/desk";
import { Avatar, ButtonLink, Container, EmptyBox, Progress } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { causes, routes } from "@/lib/constants";
import { canRun, getPost, peopleIn, type Person } from "@/lib/queries";

export const metadata: Metadata = { title: "Run your post", robots: { index: false } };
const h2 = "text-3xl heading text-ink";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getViewer();
  if (!v) redirect(`${routes.signIn}?next=${encodeURIComponent(routes.manage(slug))}`);
  const p = await getPost(slug, v.id);
  if (!p || !(await canRun(slug, v.id))) notFound();
  const people = await peopleIn(slug);
  const by = (s: string) => people.filter((x) => x.status === s);
  const [asking, going, waiting, parents] = ["pending", "going", "waitlist", "parent"].map(by);
  const came = going.filter((x) => x.days > 0);
  const unsigned = came.filter((x) => !x.certified).length;
  const live = p.status === "live";
  const started = !p.startsAt || +p.startsAt <= Date.now();
  const row = (x: Person, actions: React.ReactNode) => (
    <li key={x.handle} className="flex flex-wrap items-center gap-3 py-3.5">
      <Avatar name={x.handle} color={causes.other.color} />
      <Link href={routes.profile(x.handle)} className="mr-auto min-w-0 leading-tight">
        <span className="block font-bold text-ink">{x.name}{x.age !== null && <span className="ml-2 rounded-full bg-mist px-2 py-0.5 text-xs font-semibold">Age {x.age}, parent approved</span>}</span>
        <span className="block text-sm text-muted">@{x.handle}</span>
      </Link>
      {actions}
    </li>
  );
  return (
    <Container className="pt-6 pb-24 sm:pb-32">
      <p className="font-semibold text-brand-deep">{{ live: "Live now", cancelled: "Called off", wrapped: "Wrapped up", hidden: "Taken down" }[p.status]}</p>
      <h1 className="mt-1 text-5xl display text-ink sm:text-7xl">{p.title}</h1>
      <p className="mt-3 text-xl text-muted">{p.when}, {p.place}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <ButtonLink href={routes.event(slug)} look="outline">See the post</ButtonLink>
        <ButtonLink href={routes.chat(slug)}>Group chat</ButtonLink>
        {p.status === "wrapped" && <ButtonLink href={routes.highlight(slug)} look="dark">See the highlight</ButtonLink>}
      </div>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-14">
        <div className="min-w-0 space-y-12">
          {asking.length > 0 && (
            <section>
              <h2 className={h2}>Waiting for your OK</h2>
              <ul className="mt-3 divide-y divide-line">
                {asking.map((x) => row(x, live && <><Act run={decideSignup.bind(null, slug, x.handle, true)} done="Confirmed.">Let them in</Act><Act run={decideSignup.bind(null, slug, x.handle, false)} look="quiet" sure="Yes, say no">Say no</Act></>))}
              </ul>
            </section>
          )}
          <section>
            <h2 className={h2}>Going</h2>
            <p className="mt-1 text-muted">Hours fill in when people check in. You can correct them, or add someone who couldn&apos;t check in. Enter 0 to remove a check-in.</p>
            {going.length ? (
              <ul className="mt-3 divide-y divide-line">
                {going.map((x) => row(x, (
                  <>
                    {x.photo_id && <a href={`/api/files/${x.photo_id}`} target="_blank"><img src={`/api/files/${x.photo_id}`} alt={`Check-in photo from ${x.name}`} loading="lazy" className="size-12 rounded-xl object-cover" /></a>}
                    {x.days > 0 && <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-deep">✓ Came{x.days > 1 ? ` ${x.days} days` : ""}{x.certified ? ", signed" : ""}</span>}
                    <OneField key={x.hours} run={setHours.bind(null, slug, x.handle)} label={`Hours for ${x.name}`} hideLabel type="number" start={x.days ? String(Math.round(x.hours * 100) / 100) : ""} placeholder="Hours" button="Save" done="Hours saved." />
                    {live && x.days === 0 && <Act run={decideSignup.bind(null, slug, x.handle, false)} look="quiet" sure="Yes, remove" done="Removed.">Remove</Act>}
                  </>
                )))}
              </ul>
            ) : <EmptyBox>Nobody yet. Share your post&apos;s link to get the first few in.</EmptyBox>}
          </section>
          {waiting.length > 0 && <section><h2 className={h2}>Waiting list</h2><p className="mt-1 text-muted">They&apos;re let in automatically, in order, when a place opens up.</p><ul className="mt-3 divide-y divide-line">{waiting.map((x) => row(x, null))}</ul></section>}
          {parents.length > 0 && <p className="text-muted">{parents.length} more {parents.length === 1 ? "is" : "are"} waiting for a parent to approve.</p>}
          {live && started && (
            <section>
              <h2 className={h2}>All done?</h2>
              <p className="mt-1 mb-5 text-muted">Wrapping up closes the post and puts your results in Highlights for the next 12 hours.</p>
              <WrapUp slug={slug} />
            </section>
          )}
        </div>
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl bg-mist p-5"><Progress going={p.going} needed={p.needed} /><p className="mt-2 text-sm text-muted">{came.length} checked in. Up to {p.max} places.</p></div>
          <div className="rounded-3xl bg-brand-soft p-5">
            <h2 className="text-2xl heading text-ink">Certificates</h2>
            <p className="mt-1 mb-4 text-muted">{!came.length ? "Once people check in, sign all their certificates here in one click." : unsigned ? `${unsigned} waiting for your signature.` : "Everyone who came has one. If you change someone's hours, sign again to update it."}</p>
            {came.length > 0 && <Act run={signCertificates.bind(null, slug)} done="Signed and sent.">Sign {unsigned === 1 ? "the certificate" : "certificates"}</Act>}
          </div>
          {p.mode === "online" && <div className="rounded-3xl bg-mist p-5"><OneField run={setOnlineLink.bind(null, slug)} label="Joining link" hint="Only confirmed volunteers can see it." start={p.onlineLink ?? ""} placeholder="https://" button="Save" done="Link saved." /></div>}
          {p.mode === "venue" && live && (
            <div className="rounded-3xl bg-mist p-5">
              <h2 className="text-2xl heading text-ink">Check-in spot</h2>
              <p className="mt-1 mb-4 text-muted">{p.pinned ? "Pinned. Volunteers check in within 1 km of the pin." : "When you get to the venue, pin it so volunteers can only check in from there. Until then we just check they're around the city."}</p>
              <PinVenue slug={slug} pinned={p.pinned} />
            </div>
          )}
          {live && <Act run={cancelPost.bind(null, slug)} look="quiet" sure="Yes, call it off" done="Called off. Everyone has been told.">Call this off</Act>}
        </aside>
      </div>
    </Container>
  );
}
