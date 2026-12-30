import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { closeReport, decideVerification } from "@/actions/club";
import { Act } from "@/components/desk";
import { Container, EmptyBox } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { routes } from "@/lib/constants";
import { adminQueue } from "@/lib/queries";

export const metadata: Metadata = { title: "Team desk", robots: { index: false } };
export default async function Page() {
  if (!(await getViewer())?.isAdmin) notFound();
  const { verifications, reports } = await adminQueue();
  return (
    <Container className="pt-6 pb-24">
      <h1 className="text-5xl display text-ink sm:text-7xl">Team desk</h1>
      <div className="mt-10 grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="text-3xl heading text-ink">Badges to check</h2>
          {verifications.length ? (
            <ul className="mt-5 space-y-4">
              {verifications.map((x) => (
                <li key={x.id} className="rounded-3xl bg-mist p-5 text-ink">
                  <p className="text-xl heading"><Link href={routes.profile(x.handle)}>{x.name}</Link></p>
                  <p className="text-muted">@{x.handle}, {x.kind === "pro" ? x.profession : `organisation${x.darpan ? `, Darpan ${x.darpan}` : ""}`}</p>
                  {x.note && <p className="mt-2">{x.note}</p>}
                  {x.file_id && <a href={`/api/files/${x.file_id}`} target="_blank" className="mt-2 inline-block font-semibold underline underline-offset-4">Open the document</a>}
                  <div className="mt-4 flex flex-wrap gap-2"><Act run={decideVerification.bind(null, x.id, true)} sure="Yes, verify them" done="Verified. The document is deleted.">Verify</Act><Act run={decideVerification.bind(null, x.id, false)} look="outline" sure="Yes, decline" done="Declined. The document is deleted.">Decline</Act></div>
                </li>
              ))}
            </ul>
          ) : <EmptyBox>Nothing to check.</EmptyBox>}
        </section>
        <section>
          <h2 className="text-3xl heading text-ink">Reported posts</h2>
          {reports.length ? (
            <ul className="mt-5 space-y-4">
              {reports.map((x) => (
                <li key={x.id} className="rounded-3xl bg-mist p-5 text-ink">
                  <p className="text-xl heading"><Link href={routes.event(x.slug)}>{x.title}</Link></p>
                  <p className="mt-1">“{x.reason}” <span className="text-muted">@{x.by}</span></p>
                  <div className="mt-4 flex flex-wrap gap-2"><Act run={closeReport.bind(null, x.id, true)} sure="Yes, take it down" done="Post taken down.">Take the post down</Act><Act run={closeReport.bind(null, x.id, false)} look="outline" done="Report closed.">It&apos;s fine</Act></div>
                </li>
              ))}
            </ul>
          ) : <EmptyBox>No open reports.</EmptyBox>}
        </section>
      </div>
    </Container>
  );
}
