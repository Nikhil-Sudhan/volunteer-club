import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/account";
import { ClubAside, Container } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { routes } from "@/lib/constants";
import { flat, safeNext, type Search } from "@/lib/validate";

export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Search }) {
  const next = safeNext((await flat(searchParams)).next);
  if (await getViewer()) redirect(next ?? routes.me);
  return (
    <Container className="grid gap-12 pt-10 pb-24 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-16 lg:pt-14">
      <div className="min-w-0"><SignInForm next={next} /></div>
      <ClubAside />
    </Container>
  );
}
