"use client";
import { useEffect, useRef, type ComponentProps } from "react";

/** A row of tabs that scrolls sideways on phones and always brings the selected one into view. */
export function TabRow({ current, ...props }: ComponentProps<"nav"> & { current: string }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current, on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !on) return;
    const n = nav.getBoundingClientRect(), o = on.getBoundingClientRect();
    nav.scrollLeft += o.left - n.left - (n.width - o.width) / 2;
  }, [current]);
  return <nav ref={row} {...props} />;
}
