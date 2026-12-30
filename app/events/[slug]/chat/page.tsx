import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Chat } from "@/components/event";
import { ButtonLink, Container } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { causes, routes } from "@/lib/constants";
import { canRun, getPost } from "@/lib/queries";

export const metadata: Metadata = { title: "Group chat", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getViewer();
  if (!v) redirect(`${routes.signIn}?next=${encodeURIComponent(routes.chat(slug))}`);
  const p = await getPost(slug, v.id);
  if (!p || p.status === "hidden") notFound();
  const open = p.mine === "going" || (await canRun(slug, v.id));
  return (
    <Container className="pt-6 pb-16">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-4xl display text-ink sm:text-6xl">{p.title}</h1>
        <p className="mt-2 mb-6 text-lg text-muted">{open ? `Group chat with everyone going. ${p.when}.` : "The group chat opens once you're confirmed."}</p>
        {open ? <Chat slug={slug} color={causes[p.cause].color} /> : <ButtonLink href={routes.event(slug)}>See the post</ButtonLink>}
      </div>
    </Container>
  );
}
