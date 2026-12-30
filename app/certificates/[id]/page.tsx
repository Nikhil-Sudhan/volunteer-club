import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "@/components/desk";
import { Container, Logo } from "@/components/ui";
import { routes } from "@/lib/constants";
import { appUrl } from "@/lib/email";
import { getCertificate } from "@/lib/queries";

export const metadata: Metadata = { title: "Certificate", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const c = await getCertificate((await params).id.toUpperCase());
  if (!c) notFound();
  const qr = await QRCode.toString(`${appUrl()}${routes.certificate(c.id)}`, { type: "svg", margin: 0, color: { dark: "#1d1537", light: "#0000" } });
  const hours = Math.round(c.hours * 100) / 100;
  return (
    <Container className="pt-6 pb-24">
      <article className="pop relative mx-auto max-w-4xl overflow-hidden rounded-[2.5rem] bg-paper p-7 text-ink [--pop:11px] sm:p-14">
        <Logo id="ring-cert" className="pointer-events-none absolute -right-20 -bottom-24 size-96 text-brand/10" />
        <div className="flex items-center gap-3">
          <Logo className="size-12 text-brand" />
          <div><p className="text-xl heading leading-none">The Volunteer Club</p><p className="mt-1 text-sm text-muted">by ISHER FOUNDATION</p></div>
        </div>
        <p className="mt-10 text-lg font-semibold text-brand-deep">Certificate of volunteering</p>
        <h1 className="mt-2 text-5xl display break-words sm:text-7xl">{c.holder}</h1>
        <p className="mt-6 max-w-2xl text-2xl">{c.kind === "skills" ? "gave" : "showed up and gave"} <strong>{hours} {hours === 1 ? "hour" : "hours"}</strong> {c.kind === "skills" ? "of professional guidance through" : "to"} <strong>{c.title}</strong>.</p>
        {c.thanks.length > 0 && <ul className="mt-6 max-w-2xl space-y-2">{c.thanks.map((t, i) => <li key={i} className="rounded-2xl bg-skill-soft px-4 py-2.5">“{t}”</li>)}</ul>}
        <div className="relative mt-12 flex flex-wrap items-end justify-between gap-8">
          <dl className="space-y-3">
            <div><dt className="text-sm text-muted">Signed by</dt><dd className="text-2xl heading">{c.signed_by}</dd></div>
            <div><dt className="text-sm text-muted">Issued</dt><dd className="font-semibold">{c.issued}</dd></div>
            <div><dt className="text-sm text-muted">Certificate number</dt><dd className="font-semibold">{c.id}</dd></div>
          </dl>
          <div className="text-center"><div role="img" aria-label="QR code that opens this page" className="size-32 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} /><p className="mt-2 text-sm text-muted">Scan to verify</p></div>
        </div>
      </article>
      <div className="no-print mx-auto mt-10 flex max-w-4xl flex-wrap items-center gap-4">
        <p className="mr-auto text-lg text-ink">✓ This certificate is genuine. It belongs to <Link href={routes.profile(c.handle)} className="font-semibold underline underline-offset-4">@{c.handle}</Link>.</p>
        <PrintButton />
      </div>
    </Container>
  );
}
