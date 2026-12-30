"use client";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { toggleSlot } from "@/actions/club";
import { causes, isSkill, routes, skillFields, skillKeys } from "@/lib/constants";
import type { Post, Session } from "@/lib/types";
import { inputClass, PillTabs } from "./fields";
import { useProblem, offline } from "./hooks";
import { toast } from "./toaster";
import { Avatar, ButtonLink, buttonClass, cardClass, EmptyBox, PostCard, DemoTag, VerifiedBadge } from "./ui";

export function SkillsHub({ sessions, calls, start, pro }: { sessions: Session[]; calls: Post[]; start: { tab?: string; field?: string }; pro: boolean }) {
  const t = useTranslations("skills");
  const fieldName = useTranslations("skillFields");
  const [tab, setTab] = useState<"get" | "give">(start.tab === "give" ? "give" : "get");
  const [field, setField] = useState<string>(isSkill(start.field) ? start.field : "");
  const open = sessions.filter((s) => !field || s.field === field);
  const wanted = calls.filter((p) => p.skill && (!field || p.skill === field));
  const steps = t.raw(tab === "get" ? "getSteps.items" : "giveSteps.items") as { title: string; body: string }[];
  const heading = (id: string, title: string) => (
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id={id} className="text-3xl heading text-ink">{title}</h2></div>
  );
  return (
    <div>
      <PillTabs size="lg" label={t("tabsLabel")} value={tab} onChange={setTab} options={[{ value: "get", label: t("tabs.get") }, { value: "give", label: t("tabs.give") }]} />
      <div className="mt-8">
        <PillTabs label={t("fieldsLabel")} value={field} onChange={setField} options={[{ value: "", label: t("allFields") }, ...skillKeys.map((k) => ({ value: k as string, label: `${skillFields[k]} ${fieldName(`${k}.name`)}` }))]} />
        {field && <p className="mt-3 text-muted">{fieldName(`${field}.who`)}</p>}
      </div>
      {tab === "get" ? (
        <section aria-labelledby="sessions-heading" className="mt-10">
          {heading("sessions-heading", t("sessionsHeading"))}
          {open.length > 0 ? <ul className="mt-6 grid gap-5 sm:grid-cols-2">{open.map((s) => <li key={s.slug}><SessionCard session={s} /></li>)}</ul> : <EmptyBox>{t("noSessions")}</EmptyBox>}
        </section>
      ) : (
        <section aria-labelledby="calls-heading" className="mt-10">
          {heading("calls-heading", t("requestsHeading"))}
          {wanted.length > 0 ? <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{wanted.map((p) => <li key={p.slug}><PostCard post={p} /></li>)}</ul> : <EmptyBox>{t("noSessions")}</EmptyBox>}
        </section>
      )}
      <section aria-labelledby="steps-heading" className="mt-16 rounded-[2rem] bg-skill p-6 text-paper sm:p-10">
        <h2 id="steps-heading" className="text-4xl display sm:text-5xl">{t(tab === "get" ? "getSteps.heading" : "giveSteps.heading")}</h2>
        <ol className={`mt-8 grid gap-8 sm:grid-cols-2 ${steps.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="grid size-10 place-items-center rounded-full bg-paper text-lg font-bold text-skill">{i + 1}</span>
              <h3 className="mt-4 text-2xl heading">{s.title}</h3>
              <p className="mt-1.5 text-paper/85">{s.body}</p>
            </li>
          ))}
        </ol>
        {tab === "give" && <ButtonLink href={pro ? "/me?tab=sessions" : `${routes.join}?as=pro`} className="mt-9">{pro ? "Offer a session" : t("giveCta")}</ButtonLink>}
      </section>
      <section aria-labelledby="rules-heading" className="mt-12 max-w-3xl">
        <h2 id="rules-heading" className="text-2xl heading text-ink">{t("rulesHeading")}</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line text-lg text-ink">{(t.raw("rules") as string[]).map((r) => <li key={r} className="py-3.5">{r}</li>)}</ul>
        <Link href={routes.professional} className="mt-4 inline-block font-semibold text-brand-deep underline underline-offset-4">{t("policyLink")}</Link>
      </section>
    </div>
  );
}

function SessionCard({ session: s }: { session: Session }) {
  const t = useTranslations("skills");
  const fieldName = useTranslations("skillFields");
  const problem = useProblem();
  const id = useId();
  const [mine, setMine] = useState(s.mine ?? null);
  const [asking, setAsking] = useState(false);
  const [need, setNeed] = useState("");
  const [busy, setBusy] = useState(false);
  const holds = (m: typeof mine) => (m === "requested" || m === "confirmed" ? 1 : 0);
  const left = s.slotsLeft + holds(s.mine ?? null) - holds(mine);
  const send = async () => {
    setBusy(true);
    const r = await toggleSlot(s.slug, need).catch(() => offline);
    setBusy(false);
    if (!r.ok) return problem(r, `${routes.skills}?tab=get&field=${s.field}`);
    setMine(r.mine);
    setAsking(false);
    toast(r.mine ? "Request sent. You'll get the call link once it's confirmed." : "Request withdrawn.");
  };
  const pressed = mine !== null;
  const label = { requested: t("requested"), confirmed: "Confirmed", declined: "Not this time", done: "Done" };
  return (
    <article className={`${cardClass} flex h-full flex-col p-5`}>
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-skill-soft px-3 py-1 text-sm font-semibold text-skill"><span aria-hidden="true">{skillFields[s.field]} </span>{fieldName(`${s.field}.name`)}</span>
        {s.demo && <DemoTag />}
      </div>
      <h3 className="mt-4 text-2xl heading text-ink">{s.title}</h3>
      <Link href={routes.profile(s.pro.handle)} className="mt-3 flex items-center gap-2.5 self-start rounded-full pr-3 transition-colors hover:bg-mist">
        <Avatar name={s.pro.handle} color={causes.skills.color} />
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-ink">{s.pro.name} <VerifiedBadge kind="pro" /></span>
          <span className="block text-xs text-muted">{s.pro.profession}</span>
        </span>
      </Link>
      <ul className="mt-4 space-y-1 text-sm text-muted">
        <li className="font-semibold text-ink">{s.when}</li>
        <li>{s.length}</li>
        <li>{t("languages", { list: s.languages.join(", ") })}</li>
      </ul>
      {asking && (
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label htmlFor={id} className="block text-sm font-semibold text-ink">What do you need? A line or two is enough.</label>
          <textarea id={id} rows={2} autoFocus maxLength={500} value={need} onChange={(e) => setNeed(e.target.value)} className={`${inputClass} mt-1.5`} />
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={busy || need.trim().length < 5} className={`${buttonClass("primary", "px-5 py-2.5 text-sm")} disabled:opacity-50`}>Send request</button>
            <button type="button" onClick={() => setAsking(false)} className={buttonClass("quiet", "px-4 py-2.5 text-sm")}>Cancel</button>
          </div>
        </form>
      )}
      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <span className="text-sm font-semibold text-ink">{t("slots", { left, total: s.slots })}</span>
        {!asking && (
          <button
            type="button" aria-pressed={pressed} disabled={busy || mine === "declined" || mine === "done" || (!pressed && left <= 0)} onClick={() => (pressed ? send() : setAsking(true))}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition-colors duration-200 active:scale-[0.97] ${pressed ? "pop bg-ink text-paper" : "bg-brand text-ink hover:bg-brand-hover disabled:opacity-50"}`}
          >
            {mine ? `✓ ${label[mine]}` : t("request")}
          </button>
        )}
      </div>
    </article>
  );
}
