"use client";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toggleCrew } from "@/actions/club";
import type { ProfileKind } from "@/lib/types";
import { useProblem, offline } from "./hooks";

export function CrewButton({ handle, kind, start }: { handle: string; kind: ProfileKind; start: "requested" | "in" | null }) {
  const t = useTranslations("profile.crew");
  const problem = useProblem();
  const router = useRouter();
  const [mine, setMine] = useState(start);
  const [busy, setBusy] = useState(false);
  const on = mine !== null;
  const label = t(mine === "requested" ? "requested" : mine === "in" ? "inCrew" : kind === "person" ? "addPerson" : "joinOrg");
  return (
    <button
      type="button" aria-pressed={on} disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await toggleCrew(handle).catch(() => offline);
        setBusy(false);
        if (!r.ok) return problem(r);
        setMine(r.mine);
        router.refresh();
      }}
      className={`rounded-full px-7 py-3.5 text-base font-bold transition-colors duration-200 active:scale-[0.97] ${on ? "pop bg-ink text-paper" : "bg-brand text-ink hover:bg-brand-hover"}`}
    >
      {on ? "✓ " : "+ "}{label}
    </button>
  );
}
