import type { Metadata } from "next";
import { OrganiseWizard } from "@/components/organise";
import { Container } from "@/components/ui";
import { getViewer } from "@/lib/auth";

export const metadata: Metadata = { title: "New post" };
export default async function Page() {
  const v = await getViewer();
  return <Container className="pt-10 pb-24 sm:pt-14 sm:pb-32"><OrganiseWizard me={v && { handle: v.handle, name: v.name }} /></Container>;
}
