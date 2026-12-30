import { useTranslations } from "next-intl";
import { ButtonLink, Container } from "@/components/ui";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <Container className="py-16 pb-24 sm:py-24 sm:pb-32">
      <div className="max-w-2xl">
        <h1 className="text-5xl display text-ink sm:text-7xl">{t("title")}</h1>
        <div className="mt-6 space-y-6 text-xl text-muted">
          <p>{t("body")}</p>
          <ButtonLink href="/">{t("cta")}</ButtonLink>
        </div>
      </div>
    </Container>
  );
}
