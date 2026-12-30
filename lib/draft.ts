import type { Place } from "./places";
import type messages from "@/messages/en.json";

export const areaSizes = ["street", "km5", "km25", "place"] as const;
export const emptyDraft = {
  type: "event" as "event" | "campaign" | "online" | "skills",
  cause: "environment" as string,
  causeOther: "",
  skill: "health" as string,
  skillOther: "",
  title: "",
  summary: "",
  tasks: "",
  date: "",
  time: "",
  duration: "",
  schedule: "",
  where: "venue" as "venue" | "area" | "online",
  address: "",
  city: "",
  areaSize: "km5" as (typeof areaSizes)[number],
  areaCentre: "",
  areaPlace: null as Place | null,
  needed: "",
  maxPeople: "",
  age: "18" as "all" | "guardian" | "16" | "18",
  approval: "auto" as "auto" | "manual",
  bring: "",
};
export type Draft = typeof emptyDraft;
type ErrorKey = keyof typeof messages.wizard.errors;
export type DraftErrors = Partial<Record<keyof Draft | "safety", ErrorKey>>;

/** What's missing on one step of the "New post" form. The server runs the same checks again on publish. */
export function checkDraft(d: Draft, step: number): DraftErrors {
  const e: DraftErrors = {};
  const mode = d.type === "online" ? "online" : d.where;
  const empty = (s: string, min = 1) => String(s ?? "").trim().length < min;
  if (step === 0) {
    if (d.type !== "skills" && d.cause === "other" && empty(d.causeOther, 3)) e.causeOther = "otherCause";
    if (d.type === "skills" && d.skill === "other" && empty(d.skillOther, 3)) e.skillOther = "otherSkill";
  }
  if (step === 1) {
    if (empty(d.title, 8)) e.title = "title";
    if (empty(d.summary, 20)) e.summary = "summary";
  }
  if (step === 2) {
    if (d.type === "campaign") {
      if (empty(d.schedule)) e.schedule = "schedule";
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e.date = "date";
    if (mode === "venue") {
      if (empty(d.address)) e.address = "address";
      if (empty(d.city)) e.city = "city";
    }
    if (mode === "area") {
      if (d.areaSize === "place" && !d.areaPlace) e.areaPlace = "place";
      if (d.areaSize !== "place" && empty(d.areaCentre)) e.areaCentre = "centre";
    }
  }
  if (step === 3) {
    const needed = Number(d.needed), max = Number(d.maxPeople);
    const ok = Number.isInteger(needed) && needed >= 1 && needed <= 5000;
    if (!ok) e.needed = "needed";
    if (!Number.isInteger(max) || max < 1 || max > 10000 || (ok && max < needed)) e.maxPeople = "max";
  }
  return e;
}
