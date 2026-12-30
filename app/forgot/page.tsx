import type { Metadata } from "next";
import { ForgotForm } from "@/components/account";
import { ClubAside, Container } from "@/components/ui";

export const metadata: Metadata = { title: "Forgot password" };
export default function Page() {
  return (
    <Container className="grid gap-12 pt-10 pb-24 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-16 lg:pt-14">
      <div className="min-w-0"><ForgotForm /></div>
      <ClubAside />
    </Container>
  );
}
