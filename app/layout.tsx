import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import localFont from "next/font/local";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { BackButton, ScrollTop, SiteHeader } from "@/components/chrome";
import { Toaster } from "@/components/toaster";
import { Container, Logo, popButton } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { routes } from "@/lib/constants";
import { appUrl } from "@/lib/email";
import messages from "@/messages/en.json";
import "./globals.css";

const anek = localFont({ src: "./fonts/anek.woff2", variable: "--font-anek", weight: "100 800", declarations: [{ prop: "font-stretch", value: "75% 125%" }], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: messages.meta.title, template: `%s | ${messages.meta.title}` },
  description: messages.meta.description,
  openGraph: { siteName: messages.meta.title, type: "website" },
};
export const viewport: Viewport = { themeColor: "#fe8403" };

export default async function Layout({ children }: { children: ReactNode }) {
  const [v, t] = await Promise.all([getViewer(), getTranslations()]);
  return (
    <html lang="en" className={`${anek.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("tvc-motion")==="paused")document.documentElement.dataset.motion="paused"}catch(e){}` }} />
      </head>
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <a className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3" href="#main">{t("nav.skip")}</a>
          <SiteHeader me={v && { handle: v.handle, unseen: v.unseen }} />
          <BackButton />
          <main className="flex-1 overflow-x-clip" id="main">{children}</main>
          <Footer signedIn={!!v} t={t} />
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

const pill =
  "pop pop-lift inline-block rounded-full px-4 py-1.5 font-semibold text-paper [--pop-border:rgb(255_255_255/0.35)] [--pop-color:rgb(255_255_255/0.35)] [--pop:3px] hover:bg-brand hover:text-ink hover:[--pop-border:var(--color-brand)] hover:[--pop-color:var(--color-brand-deep)]";

function Footer({ t, signedIn }: { t: Awaited<ReturnType<typeof getTranslations<never>>>; signedIn: boolean }) {
  const list = (title: string, items: [string, string][]) => (
    <div>
      <h2 className="text-lg font-bold text-paper">{title}</h2>
      <ul className="mt-4 flex flex-wrap gap-x-2.5 gap-y-3.5">{items.map(([href, label]) => <li key={href}><Link className={pill} href={href}>{label}</Link></li>)}</ul>
    </div>
  );
  return (
    <footer className="overflow-hidden bg-ink text-paper">
      <div aria-hidden="true" className="pausable marquee-viewport overflow-hidden border-b-2 border-paper/15 py-6 sm:py-8">
        <ul className="marquee-track motion items-center" style={{ "--dur": "50s", "--gap": "2.5rem" } as React.CSSProperties}>
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className={`flex shrink-0 items-center gap-10 ${i > 3 ? "loop-copy" : ""}`}>
              <span className={`text-6xl display whitespace-nowrap sm:text-8xl ${i % 2 ? "outline-text" : "text-brand"}`}>{t("brand.tagline")}</span>
              <Logo className="size-10 shrink-0 text-brand sm:size-14" />
            </li>
          ))}
        </ul>
      </div>
      <Container className="grid gap-12 py-14 md:grid-cols-[1.3fr_1fr_1fr]">
        <div className="max-w-sm">
          <div className="flex items-center gap-3">
            <Logo className="size-12 text-brand" />
            <div>
              <p className="text-2xl heading leading-none">{t("brand.name")}</p>
              <p className="mt-1 text-sm text-paper/65">{t("brand.by")}</p>
            </div>
          </div>
          <p className="sr-only">{t("brand.tagline")}</p>
          <p className="mt-6 text-paper/80">{t("footer.about")} {t("footer.initiative")}.</p>
          <Link className={`${popButton} mt-7 [--pop-border:var(--color-brand)] [--pop-color:var(--color-brand-deep)]`} href={signedIn ? routes.me : routes.join}>{t(signedIn ? "nav.me" : "footer.cta")}</Link>
        </div>
        {list(t("footer.platform"), [
          [routes.explore, t("nav.explore")], [routes.skills, t("nav.skills")], [routes.highlights, t("nav.highlights")], [routes.organise, t("nav.organise")], [routes.howItWorks, t("nav.howItWorks")],
        ])}
        {list(t("footer.policies"), [
          [routes.terms, t("legal.terms.title")], [routes.privacy, t("legal.privacy.title")], [routes.guidelines, t("legal.guidelines.title")],
          [routes.professional, t("legal.professional.title")], [routes.disclaimer, t("legal.disclaimer.title")],
        ])}
      </Container>
      <div className="border-t-2 border-paper/15">
        <Container className="flex flex-wrap items-center justify-between gap-4 pt-5 pb-7 text-sm text-paper/65">
          <p>{t("footer.copyright", { year: String(new Date().getFullYear()) })}</p>
          <ScrollTop />
        </Container>
      </div>
    </footer>
  );
}
