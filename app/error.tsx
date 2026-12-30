"use client";
import { buttonClass, Container } from "@/components/ui";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Container className="py-16 pb-24 sm:py-24 sm:pb-32">
      <h1 className="text-5xl display text-ink sm:text-7xl">That didn&apos;t load</h1>
      <p className="mt-6 mb-6 text-xl text-muted">Something went wrong on our side. Please try again.</p>
      <button type="button" onClick={() => retry()} className={buttonClass()}>Try again</button>
    </Container>
  );
}
