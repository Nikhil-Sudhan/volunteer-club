import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleDetails } from "@/actions/auth";
import { JoinFlow } from "@/components/account";
import { ClubAside, Container } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { routes } from "@/lib/constants";
import { flat, safeNext, type Search } from "@/lib/validate";

export const metadata: Metadata = { title: "Join the Club" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  const s = await flat(searchParams);
  const next = safeNext(s.next);
  if (await getViewer()) redirect(next ?? routes.me);
  const google = s.google ? await googleDetails() : null;
  const as = ["person", "org", "pro"].includes(s.as ?? "") ? s.as! : null;
  return (
    <Container className="grid gap-12 pt-10 pb-24 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-16 lg:pt-14">
      <div className="min-w-0"><JoinFlow key={String(as)} as={as} next={next} google={google} /></div>
      <ClubAside />
    </Container>
  );
}
