import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { OrganiseStart } from "@/components/organise";
import { Container, Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Organise" };
export default function Page() {
  const t = useTranslations("organise");
  return (
    <>
      <section className="relative overflow-hidden bg-brand-field text-ink">
        <Logo id="ring-organise" className="pointer-events-none absolute -right-16 -bottom-24 size-[28rem] text-ink/10 sm:size-[36rem]" />
        <Container className="relative pt-12 pb-16 sm:pt-16 sm:pb-24">
          <h1 className="max-w-4xl text-7xl display sm:text-9xl">{t("title")}</h1>
          <p className="mt-6 mb-9 max-w-xl text-xl">{t("lede")}</p>
          <OrganiseStart />
        </Container>
      </section>
      <Container className="grid gap-14 py-16 sm:py-24 lg:grid-cols-2 lg:gap-16">
        <section aria-labelledby="types-heading">
          <h2 className="text-4xl heading text-ink" id="types-heading">{t("typesHeading")}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {([["event", "📍"], ["campaign", "🔁"], ["online", "💻"], ["skills", "🎓"]] as const).map(([k, emoji]) => (
              <li key={k} className="rounded-3xl bg-mist p-5">
                <span aria-hidden="true" className="text-3xl">{emoji}</span>
                <h3 className="mt-3 text-xl heading text-ink">{t(`types.${k}.title`)}</h3>
                <p className="mt-1 text-muted">{t(`types.${k}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="after-heading">
          <h2 className="text-4xl heading text-ink" id="after-heading">{t("afterHeading")}</h2>
          <ol className="mt-6 space-y-4">
            {(t.raw("after") as string[]).map((x, i) => (
              <li key={x} className="flex gap-4 text-lg text-ink"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink font-bold text-paper">{i + 1}</span><span className="pt-0.5">{x}</span></li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-muted">{t("afterNote")}</p>
        </section>
      </Container>
    </>
  );
}
