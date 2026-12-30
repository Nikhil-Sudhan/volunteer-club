import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ExploreView } from "@/components/browse";
import { Container } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { findPeople, livePosts } from "@/lib/queries";
import { flat, type Search } from "@/lib/validate";

export const metadata: Metadata = { title: "Explore" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  const [t, v, start] = await Promise.all([getTranslations("explore"), getViewer(), flat(searchParams)]);
  const [posts, people] = await Promise.all([livePosts(v?.id ?? null), start.q ? findPeople(start.q) : []]);
  return (
    <Container className="pt-10 pb-24 sm:pt-14 sm:pb-32">
      <h1 className="text-6xl display text-ink sm:text-8xl">{t("title")}</h1>
      <p className="mt-4 mb-8 max-w-2xl text-xl text-muted">{t("lede")}</p>
      <ExploreView key={JSON.stringify(start)} posts={posts} people={people} start={start} />
    </Container>
  );
}
