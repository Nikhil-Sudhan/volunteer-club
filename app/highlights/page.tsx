import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HighlightsView } from "@/components/browse";
import { Container } from "@/components/ui";
import { freshHighlights } from "@/lib/queries";
import { flat, type Search } from "@/lib/validate";

export const metadata: Metadata = { title: "Highlights" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  const [t, start, list] = await Promise.all([getTranslations("highlights"), flat(searchParams), freshHighlights()]);
  return (
    <>
      <div className="border-b-2 border-ink bg-brand-field text-ink">
        <Container className="pt-12 pb-12 sm:pt-16 sm:pb-16">
          <h1 className="text-7xl display sm:text-9xl">{t("title")}</h1>
          <p className="mt-4 max-w-2xl text-xl">{t("lede")}</p>
        </Container>
      </div>
      <Container className="pt-10 pb-24 sm:pb-32"><HighlightsView highlights={list} startPlace={start.place} /></Container>
    </>
  );
}
