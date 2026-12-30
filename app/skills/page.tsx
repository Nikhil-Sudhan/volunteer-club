import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SkillsHub } from "@/components/skills";
import { Container } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { livePosts, openSessions } from "@/lib/queries";
import { flat, type Search } from "@/lib/validate";

export const metadata: Metadata = { title: "Skills for a Cause" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  const [t, v, start] = await Promise.all([getTranslations("skills"), getViewer(), flat(searchParams)]);
  const [sessions, posts] = await Promise.all([openSessions(v?.id ?? null), livePosts(v?.id ?? null)]);
  return (
    <>
      <div className="bg-skill text-paper">
        <Container className="pt-12 pb-14 sm:pt-16 sm:pb-20">
          <h1 className="text-7xl display sm:text-9xl">{t("title")}</h1>
          <p className="mt-5 max-w-2xl text-xl text-paper/90">{t("lede")}</p>
        </Container>
      </div>
      <Container className="pt-10 pb-24 sm:pb-32">
        <SkillsHub key={JSON.stringify(start)} sessions={sessions} calls={posts.filter((p) => p.skill)} start={start} pro={v?.kind === "pro"} />
      </Container>
    </>
  );
}
