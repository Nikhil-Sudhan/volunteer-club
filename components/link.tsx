import NextLink from "next/link";
import type { ComponentProps } from "react";

/** Next.js loads every visible link in advance by default. Each load runs a server function, so we wait for the click. */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
